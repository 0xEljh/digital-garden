"""Measure subagents that T3 runs start natively. They have no T3 run of their own.

A helper is one native session. It counts once in each week it was active, on its
last active day that week, however often its parent resumes it.
"""

import json
import sys
from collections import defaultdict
from dataclasses import dataclass
from datetime import UTC, date, datetime, timedelta

if __package__:
    from .usage import TIMED_TOOLS, TIMED_TYPES, _cost, _merge, _ms, _query, _waits
else:
    from usage import TIMED_TOOLS, TIMED_TYPES, _cost, _merge, _ms, _query, _waits


@dataclass(frozen=True)
class Helper:
    day: str
    raw: str
    ms: int
    nanos: int | None

    @property
    def week(self):
        day = date.fromisoformat(self.day)
        return (day - timedelta(days=day.weekday())).isoformat()


def _day(ms):
    return datetime.fromtimestamp(ms / 1000, UTC).date()


def _monday(ms):
    day = _day(ms)
    return (day - timedelta(days=day.weekday())).isoformat()


def _summarize(replies, intervals, weeks, waits=()):
    """Split one helper by week. Replies are (end, raw model, nanodollars or None)."""
    by_week = defaultdict(lambda: ([], []))
    for reply in replies:
        by_week[_monday(reply[0])][0].append(reply)
    for start, end in intervals:
        by_week[_monday(end)][1].append((start, end))
    for week, (found, spans) in by_week.items():
        if week not in weeks or not found:
            continue
        end, raw, _ = max(found, key=lambda reply: reply[0])
        costs = [nanos for _, _, nanos in found]
        # One price per helper: never blend models or publish a partial total.
        known = None not in costs and len({model for _, model, _ in found}) == 1
        active = sum(
            b - a - sum(max(0, min(y, b) - max(x, a)) for x, y in waits)
            for a, b in _merge(spans)
        )
        yield Helper(
            _day(end).isoformat(), raw, max(0, active), sum(costs) if known else None
        )


def _linked(db, driver):
    """Map native sessions to T3 threads, and list those that own T3 runs."""
    threads, owners = {}, set()
    for session, thread, owns in _query(
        db,
        """SELECT payload_json->>'$.nativeThreadRef.nativeId', thread_id,
                  thread_id IN (SELECT thread_id FROM @runs)
           FROM @provider_threads WHERE driver = ?""",
        (driver,),
    ):
        if session:
            threads[session] = thread
            if owns:
                owners.add(session)
    return threads, owners


def _spans(db, thread):
    return [
        (_ms(start), _ms(end))
        for kind, start, end, tool in _query(
            db,
            f"""SELECT type, payload_json->>'$.startedAt', payload_json->>'$.completedAt',
                       lower(payload_json->>'$.toolName')
                FROM @turn_items WHERE thread_id = ? AND status IN ('completed','failed')
                  AND type IN ({",".join("?" * len(TIMED_TYPES))})""",
            (thread, *TIMED_TYPES),
        )
        if start and end and (kind != "dynamic_tool" or tool in TIMED_TOOLS)
    ]


def _opencode(db, weeks, waits):
    threads, owners = _linked(db, "opencode")
    children = defaultdict(list)
    # Forks copy their source's history, so their replies are not new work.
    for session, parent in db.execute(
        "SELECT id, parent_id FROM oc.session_v2 WHERE parent_id IS NOT NULL AND fork_session_id IS NULL"
    ):
        children[parent].append(session)
    pending = [child for owner in owners for child in children[owner]]
    since = _ms(weeks[0] + "T00:00:00+00:00")
    while pending:
        session = pending.pop()
        # A delegated task has its own T3 run, which already counts it.
        if session in owners:
            continue
        pending.extend(children[session])
        replies = []
        for end, provider, model, tokens, error in db.execute(
            """SELECT data->>'$.time.completed', data->>'$.model.providerID',
                      data->>'$.model.id', data->'$.tokens', data->'$.error'
               FROM oc.session_message
               WHERE session_id = ? AND type = 'assistant' AND time_created >= ?""",
            (session, since),
        ):
            tokens = json.loads(tokens) if tokens else None
            if not end or not model or (error and not tokens):
                continue
            raw = f"{provider}/{model}"
            nanos = tokens and _cost(
                raw,
                tokens["input"],
                tokens["cache"]["read"],
                tokens["cache"]["write"],
                tokens["output"] + tokens["reasoning"],
            )
            replies.append((end, raw, nanos))
        if replies:
            thread = threads.get(session)
            spans = _spans(db, thread) if thread else []
            yield from _summarize(replies, spans, weeks, waits.get(thread, ()))


def _records(path):
    with path.open(errors="replace") as lines:
        for number, line in enumerate(lines, 1):
            try:
                record = json.loads(line)
            except ValueError:
                # Concurrent writers occasionally interleave a record.
                print(f"Skipped {path.name}:{number}: invalid JSON", file=sys.stderr)
                continue
            if record.get("type") in ("user", "assistant"):
                yield record


def _claude(db, projects, weeks):
    """T3 stores no durations for these replies, so read Claude Code's transcripts.

    Each reply spans from the record before it, which includes the wait for the first
    token. T3 omits that wait when it times a main agent.
    """
    if not projects.is_dir():
        raise ValueError("Missing Claude Code transcripts")
    _, owners = _linked(db, "claudeAgent")
    seen = set()
    for folder in sorted(projects.glob("*/*/subagents")):
        if folder.parent.name not in owners:
            continue
        # Forked agents can start with a copy of the main conversation.
        main = folder.parent.with_suffix(".jsonl")
        if main.exists():
            seen.update(r["message"].get("id") for r in _records(main))
        for path in sorted(folder.rglob("agent-*.jsonl")):
            replies, spans, calls, previous = {}, [], {}, None
            for record in _records(path):
                at, message = _ms(record["timestamp"]), record["message"]
                content = message.get("content")
                blocks = content if isinstance(content, list) else []
                if record["type"] == "assistant":
                    key, model = message["id"], message["model"]
                    if model != "<synthetic>" and key not in seen:
                        used = message["usage"]
                        nanos = _cost(
                            model,
                            used["input_tokens"],
                            used["cache_read_input_tokens"],
                            used["cache_creation_input_tokens"],
                            used["output_tokens"],
                        )
                        # Every block of a reply repeats its usage. Keep the last.
                        replies[key] = (at, model, nanos)
                        if previous is not None:
                            spans.append((previous, at))
                        for block in blocks:
                            if block["type"] == "tool_use":
                                calls[block["id"]] = (at, block["name"].lower())
                for block in blocks:
                    if block.get("type") == "tool_result":
                        start, tool = calls.pop(block["tool_use_id"], (at, None))
                        if tool in TIMED_TOOLS:
                            spans.append((start, at))
                previous = at
            seen.update(replies)
            yield from _summarize(replies.values(), spans, weeks)


def _other(db, weeks, waits):
    """T3 times the remaining native helpers but has no token counts for them."""
    for thread, raw in _query(
        db,
        """SELECT DISTINCT child_thread_id, payload_json->>'$.model' FROM @subagents
           WHERE origin = 'provider_native' AND driver NOT IN ('opencode','claudeAgent')
             AND child_thread_id IS NOT NULL""",
    ):
        spans = _spans(db, thread)
        replies = [(end, raw, None) for _, end in spans]
        yield from _summarize(replies, spans, weeks, waits.get(thread, ()))


def helpers(db, projects, weeks):
    waits = _waits(db)
    return [
        *_opencode(db, weeks, waits),
        *_claude(db, projects, weeks),
        *_other(db, weeks, waits),
    ]

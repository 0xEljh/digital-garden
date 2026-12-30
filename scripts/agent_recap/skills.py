"""Resolve private skill evidence to public weekly counts."""

import hashlib
import json
import re
from collections import Counter, defaultdict
from datetime import datetime


# Reviewed labels from lib/dashboard/skills.ts. Never publish arbitrary tool inputs.
SKILLS = frozenset(
    """
    address-feedback browser-qa cleanup-basic colorfigures delicate design-docs
    design-review designing-deep-modules find-docs github-attachments github-cli
    high-standards implementation-review minicharts pr research retro splice
    splice-pr statechart technical-writing tinycharts wizard writing-for-agents
""".split()
)
TOKEN = re.compile(r"(?:^|\s)\$([a-zA-Z][a-zA-Z0-9:_-]*)(?=\s|$)")


def _expanded(name, arguments, text):
    """Compare the delivered prompt with a reviewed command body and arguments."""
    text = text.strip()
    if name == "high-standards":
        prefix, sep, task = text.partition("\n\nTask:")
        if not sep or task.strip() != arguments:
            return False
        body = prefix + sep
        # The original long-form command predates the skill-file version.
        return (
            prefix
            == "Read and follow `~/.config/opencode/skills/high-standards/SKILL.md`."
            or hashlib.sha256(body.encode()).hexdigest()
            == "3db221497b0fffd92186ffb75d97316c1ca7470103b5f70a0b354ebb3400c18d"
        )
    if name == "address-feedback":
        return text == (
            f"Here is feedback from reviewers on {arguments}\n\n"
            "For each point raised, you may accept or push back, with justification.\n\n"
            "Reviewers are not always right. Escalate all non-trivial decisions to me. "
            "We can discuss. Use the question asking tool where applicable."
        )
    if name == "design-review":
        return not arguments and text == (
            "Review the design document for design issues, overlooked considerations, blindspots.\n"
            "Flag alternatives that may not have been considered.\nHighlight logic errors too."
        )
    return False


def _maintenance(db):
    children = defaultdict(list)
    blocked = set()
    for session, parent, fork, worker in db.execute("""
        SELECT id, parent_id, fork_session_id,
               metadata->>'$.attempt_id' IS NOT NULL OR directory LIKE '%/pr-maintenance/checkouts/%'
        FROM oc.session_v2
    """):
        if worker:
            blocked.add(session)
        for source in (parent, fork):
            if source:
                children[source].append(session)
    pending = list(blocked)
    while pending:
        for child in children[pending.pop()]:
            if child not in blocked:
                blocked.add(child)
                pending.append(child)
    return blocked


def _specialist(prompt):
    # Only the first assignment matters: a worker can later delegate to a specialist.
    text = re.sub(
        r"^act as the \w+ sub-agent for this task\.\s*", "", prompt.strip().lower()
    )
    text = text.replace("`", "").replace("*", "")
    return re.match(
        r"(?:(?:you are|act as|serve as|work as|role:|as|be|perform|run|follow|read(?: and follow)?|use)"
        r"\s+(?:(?:the|a|an|role of|named|agent|role|our|independent|my|for|as)\s+)*)?"
        r"(?:pr-creator|acceptance-(?:user|contract|redteam)|implementation-reviewer(?:-heavy|-glm)?"
        r"|reviewer(?:-architecture|-independent|-systems|-redteam|-referee)?"
        r"|researcher(?:-heavy)?|readability|shared-reviewer|explore|general)(?:\s|[.,:]|$)",
        text,
    )


def _owners(db):
    blocked = _maintenance(db)
    excluded = {
        thread
        for thread, session in db.execute("""
        SELECT thread_id, payload_json->>'$.nativeThreadRef.nativeId'
        FROM orchestration_v2_projection_provider_threads WHERE driver='opencode'
    """)
        if session in blocked
    }
    threads = dict(
        db.execute("""
        SELECT thread_id, payload_json->>'$.lineage.relationshipToParent'
        FROM orchestration_v2_projection_threads
    """)
    )
    isolated = {
        thread
        for (thread,) in db.execute("""
        SELECT r.thread_id FROM orchestration_v2_projection_runs r
        JOIN orchestration_v2_projection_threads t ON t.thread_id=r.thread_id
        JOIN orchestration_v2_projection_threads p
          ON p.thread_id=t.payload_json->>'$.lineage.parentThreadId'
        WHERE r.ordinal=1 AND r.payload_json->>'$.workspacePreparation.type'='worktree'
          AND t.payload_json->>'$.worktreePath' IS NOT NULL
          AND t.payload_json->>'$.worktreePath' IS NOT p.payload_json->>'$.worktreePath'
    """)
    }
    parents = {}
    workers = set()
    for child, parent, origin, session, prompt in db.execute("""
        SELECT child_thread_id, thread_id, origin, payload_json->>'$.nativeTaskRef.nativeId',
               CASE WHEN origin='app_owned' THEN payload_json->>'$.prompt' END
        FROM orchestration_v2_projection_subagents
        WHERE child_thread_id IS NOT NULL ORDER BY started_at, subagent_id
    """):
        if session in blocked:
            excluded.add(child)
        if child in parents:
            if parents[child] != parent:
                excluded.add(child)
            continue
        parents[child] = parent
        if (
            origin == "app_owned"
            and child in isolated
            and not _specialist(prompt or "")
        ):
            workers.add(child)

    def owner(thread):
        seen = set()
        primary = None
        while thread in threads and thread not in excluded and thread not in seen:
            seen.add(thread)
            if thread not in parents:
                if threads[thread] != "subagent":
                    return primary or thread
                break
            if not primary and thread in workers:
                primary = thread
            thread = parents[thread]
        return None

    return owner


def _ms(timestamp):
    return round(datetime.fromisoformat(timestamp).timestamp() * 1000)


def _deliveries(db, requests):
    # Check overlapping runs, including unmeasured ones, before assigning native evidence.
    intervals = defaultdict(list)
    targets = {}
    for run, session, start, end in db.execute("""
        SELECT r.run_id, p.payload_json->>'$.nativeThreadRef.nativeId',
               r.payload_json->>'$.startedAt', r.completed_at
        FROM orchestration_v2_projection_runs r
        JOIN orchestration_v2_projection_provider_threads p USING(provider_thread_id)
        WHERE p.driver='opencode'
    """):
        if session and start:
            bounds = (_ms(start), _ms(end) if end else float("inf"))
            intervals[session].append(bounds)
            if run in requests and end:
                targets[run] = (session, *bounds)
    deliveries = defaultdict(list)
    for run, bounds in targets.items():
        for at, data in db.execute(
            """
            SELECT time_created, data FROM oc.session_message
            WHERE session_id=? AND type='user' AND time_created BETWEEN ? AND ? ORDER BY seq
        """,
            bounds,
        ):
            if sum(a <= at <= b for a, b in intervals[bounds[0]]) == 1:
                deliveries[run].append((at, json.loads(data)))
    return deliveries


def _tools(db, run, thread):
    for at, kind, raw in db.execute(
        """
        SELECT coalesce(payload_json->>'$.completedAt', updated_at),
               lower(payload_json->>'$.toolName'), payload_json->'$.input'
        FROM orchestration_v2_projection_turn_items
        WHERE run_id=? AND thread_id=? AND type='dynamic_tool' AND status='completed'
          AND lower(payload_json->>'$.toolName') IN ('read','skill')
    """,
        (run, thread),
    ):
        args = json.loads(raw or "null")
        if not isinstance(args, dict) or not at:
            continue
        if kind == "skill":
            name = args.get("id") or args.get("skill") or args.get("name")
        else:
            path = args.get("path") or args.get("filePath") or ""
            if not isinstance(path, str) or not path.endswith("/SKILL.md"):
                continue
            name = path.split("/")[-2]
        if isinstance(name, str) and name in SKILLS:
            yield _ms(at), name


def _invocations(db, measured):
    requests = defaultdict(lambda: defaultdict(list))
    for run, thread, created, raw in db.execute("""
        SELECT run_id, thread_id, created_at, payload_json
        FROM orchestration_v2_projection_messages WHERE role='user'
    """):
        if run not in measured:
            continue
        message = json.loads(raw)
        author = message.get("createdBy")
        if (author, message.get("creationSource")) not in {
            ("user", "web"),
            ("user", "mobile"),
            ("agent", "mcp"),
            ("agent", "provider"),
        } or any(
            message.get(k)
            for k in ("scheduledTaskId", "delegatedCompletion", "notification")
        ):
            continue
        text = (message.get("text") or "").strip()
        names = set(TOKEN.findall(text)) & SKILLS
        command = re.match(r"^/([\w-]+)(?:\s+(.*))?$", text, re.S)
        if command and command[1] in SKILLS:
            names.add(command[1])
        for name in names:
            arguments = (command[2] or "") if command and command[1] == name else None
            requests[run][name].append((_ms(created), thread, author, arguments))

    deliveries = _deliveries(db, requests)
    for run, skills in requests.items():
        tools = None
        for name, messages in skills.items():
            messages.sort(key=lambda m: m[0])
            for index, (at, thread, author, arguments) in enumerate(messages):
                # An unresolved earlier request would also claim the later evidence.
                end = (
                    messages[index + 1][0]
                    if index + 1 < len(messages)
                    else float("inf")
                )
                native = [d for t, d in deliveries[run] if at <= t < end]
                if arguments is not None:
                    if not native or not _expanded(
                        name, arguments, native[0].get("text") or ""
                    ):
                        break
                    if any(
                        _expanded(name, arguments, d.get("text") or "")
                        for d in native[1:]
                    ):
                        break
                else:
                    attachments = sum(
                        any(s.get("name") == name for s in d.get("skills") or ())
                        for d in native
                    )
                    if attachments > 1:
                        break
                    if not attachments:
                        if author != "user":
                            break
                        if tools is None:
                            tools = list(_tools(db, run, thread))
                        # Repeated reads/calls confirm a request only once.
                        if not any(at <= t < end and n == name for t, n in tools):
                            break
                yield measured[run], author, thread, name


def rankings(db, weeks, measured, calls):
    """Count messages and distinct primary threads; return only reviewed aggregates."""
    owner = _owners(db)
    users = {w: Counter() for w in weeks}
    agents = {w: defaultdict(set) for w in weeks}
    for thread, name, week in calls:
        if week in agents and isinstance(name, str) and name in SKILLS:
            if primary := owner(thread):
                agents[week][name].add(primary)
    for week, author, thread, name in _invocations(db, measured):
        primary = owner(thread)
        if week in users and primary:
            if author == "user":
                users[week][name] += 1
            else:
                agents[week][name].add(primary)

    last = {}
    result = {}
    for week in weeks:
        returns = defaultdict(Counter)
        for name, threads in agents[week].items():
            for thread in threads:
                previous = last.get((thread, name))
                if previous:
                    returns[previous][name] += 1
                last[thread, name] = week
        result[week] = {
            "userSkills": dict(users[week]),
            "agentSkills": {name: len(ids) for name, ids in agents[week].items()},
            "returningAgents": {w: dict(counts) for w, counts in returns.items()},
        }
    return result

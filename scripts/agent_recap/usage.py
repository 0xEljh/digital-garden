"""Project T3 completions into public weekly totals and private skill evidence."""

import json
import re
from collections import Counter, defaultdict
from dataclasses import dataclass
from datetime import UTC, date, datetime, timedelta


MODELS = {
    "gpt-6-luna": "GPT-6 Luna",
    "gpt-6-sol": "GPT-6 Sol",
    "gpt-6-astra": "GPT-6 Astra",
    "gpt-6.1-sol": "GPT-6.1 Sol",
    "gpt-6.2-sol": "GPT-6.2 Sol",
    "gpt-6.2-astra": "GPT-6.2 Astra",
    "gpt-6.3-astra": "GPT-6.3 Astra",
    "claude-opus-5-5": "Claude Opus 5.5",
    "claude-opus-5-6": "Claude Opus 5.6",
    "claude-sonnet-5-5": "Claude Sonnet 5.5",
    "claude-haiku-5-5": "Claude Haiku 5.5",
    "claude-fable-5-1": "Claude Fable 5.1",
    "claude-fable-5-2": "Claude Fable 5.2",
    "gemini-4-neon": "Gemini 4 Neon",
    "deepseek-v4.1-flash": "DeepSeek V4.1 Flash",
    "muse-spark-1.3-contributor": "Muse Spark 1.3 Contributor",
    "kimi-k3": "Kimi K3",
    "k3": "Kimi K3",
    "kimi-k3.1-pro": "Kimi K3.1 Pro",
    "hy4": "Hy4",
    "glm-5.3": "GLM 5.3",
    "glm-5.3-flash": "GLM 5.3 Flash",
    "glm-5.4": "GLM 5.4",
}

# LiteLLM model_prices_and_context_window.json, 2026-12-28, standard tier.
# Nanodollars/token (fresh, cache read, cache write, output including reasoning).
# Integer amounts retain fractional microdollars until the weekly allocation.
RATES = {
    "gpt-6-luna": (100, 10, 125, 500),
    "gpt-6-sol": (2000, 200, 2500, 10000),
    "gpt-6-astra": (10000, 1000, 12500, 50000),
    "gpt-6.1-sol": (2000, 100, 2500, 10000),
    "gpt-6.2-sol": (2000, 100, 2500, 10000),
    "gpt-6.2-astra": (8000, 400, 10000, 40000),
    "gpt-6.3-astra": (8000, 400, 10000, 40000),
    "claude-opus-5-5": (4000, 200, 5000, 20000),
    "claude-opus-5-6": (4000, 200, 5000, 20000),
    "claude-sonnet-5-5": (2000, 100, 2500, 10000),
    "claude-haiku-5-5": (100, 10, 125, 500),
    "claude-fable-5-1": (10000, 250, 12500, 50000),
    "claude-fable-5-2": (8000, 200, 10000, 40000),
    "opencode/claude-fable-5-2": (8000, 200, 10000, 40000),
    "gemini/gemini-4-neon": (3000, 150, None, 15000),
    "opencode_go/deepseek-v4.1-flash": (300, 6, None, 1200),
    "meta/muse-spark-1.3-contributor": (100, 2, None, 200),
    "opencode/kimi-k3": (3000, 300, 3000, 15000),
    "moonshot/k3": (3000, 300, 3000, 15000),
    "opencode_go/kimi-k3.1-pro": (2000, 200, 2000, 10000),
    "opencode_go/hy4": (834, 42, None, 2501),
    "opencode/glm-5.3": (560, 104, None, 1760),
    "opencode/glm-5.3-flash": (150, 30, None, 500),
    "opencode_go/glm-5.3": (1400, 260, None, 4400),
    "opencode_go/glm-5.4": (1400, 260, None, 4400),
    "zai/glm-5.3": (1400, 260, None, 4400),
    "zai/glm-5.3-flash": (150, 30, None, 500),
    "zai/glm-5.4": (1400, 260, None, 4400),
}

TIMED_TYPES = (
    "reasoning",
    "assistant_message",
    "file_change",
    "file_search",
    "web_search",
    "dynamic_tool",
)
TIMED_TOOLS = {
    "read",
    "write",
    "edit",
    "grep",
    "glob",
    "webfetch",
    "websearch",
    "skill",
    "patch",
    "apply_patch",
    "file_read",
    "file_write",
    "file_edit",
}


def _query(db, sql, params=()):
    return db.execute(sql.replace("@", "orchestration_v2_projection_"), params)


def _ms(stamp):
    return round(datetime.fromisoformat(stamp).timestamp() * 1000)


def _utc_day(stamp):
    return datetime.fromisoformat(stamp).astimezone(UTC).date().isoformat()


def _base(raw):
    name = (raw or "").split("/")[-1].removesuffix("-ultrafast").removesuffix("-fast")
    # Antigravity adds the thinking level to its native model names.
    return re.sub(r"^(gemini-.+)-(?:low|medium|high)$", r"\1", name)


@dataclass(frozen=True)
class Run:
    thread: str
    provider_thread: str
    driver: str
    start: int
    end: int
    raw: str
    model: str
    week: str
    day: int


def _rates(raw, base):
    if raw.startswith("opencode-go/"):
        prefix = "meta/" if base == "muse-spark-1.3-contributor" else "opencode_go/"
    elif raw.startswith("opencode/"):
        prefix = "opencode/"
    elif raw.startswith("zai-coding-plan/"):
        prefix = "zai/"
    elif raw.startswith("kimi-code-plan-global/"):
        prefix = "moonshot/"
    elif base == "gemini-4-neon":
        prefix = "gemini/"
    else:
        prefix = ""
    return RATES.get(prefix + base)


def _cost(raw, fresh, reads, writes, outputs):
    """Return nanodollars, or None without a listed rate. Outputs include reasoning."""
    rates = _rates(raw, _base(raw))
    if not rates or (writes and not rates[2]):
        return None
    amounts = (fresh, reads, writes, outputs)
    return sum(n * (rate or 0) for n, rate in zip(amounts, rates, strict=True))


def _price(run, turn_model, tokens):
    if (
        not isinstance(tokens, dict)
        or tokens.get("usageScope") != "main_agent"
        or tokens.get("usageStatus") != "complete"
    ):
        return None
    base = _base(run.raw)
    valid = [run.raw]
    if run.driver == "antigravity":
        valid = [base + "-" + level for level in ("low", "medium", "high")]
    if turn_model and turn_model not in valid:
        return None
    if tokens.get("models") and tokens["models"] not in [[model] for model in valid]:
        return None
    counts = [
        tokens.get(key)
        for key in (
            "inputTokens",
            "cachedInputTokens",
            "cacheCreationTokens",
            "outputTokens",
            "reasoningTokens",
        )
    ]
    if not all(type(n) is int and n >= 0 for n in counts):
        return None
    inputs, reads, writes, outputs, reasoning = counts
    if inputs < reads + writes or outputs < reasoning:
        return None
    return _cost(run.raw, inputs - reads - writes, reads, writes, outputs)


def _prices(db, runs, ids):
    prices = {}
    for key, thread, provider, status, model, tokens in _query(
        db,
        f"""
        SELECT a.run_id, t.thread_id, t.provider_thread_id, t.status,
               t.payload_json->>'$.model', t.payload_json->'$.turnTokenUsage'
        FROM @run_attempts a JOIN @provider_turns t ON t.run_attempt_id = a.attempt_id
        WHERE a.run_id IN ({",".join("?" * len(ids))})
    """,
        ids,
    ):
        run = runs[key]
        # Even an incomplete or misaligned second turn prevents single-turn pricing.
        if (
            key in prices
            or status != "completed"
            or (thread, provider) != (run.thread, run.provider_thread)
        ):
            prices[key] = None
        else:
            prices[key] = _price(run, model, json.loads(tokens) if tokens else None)
    return prices


def _waits(db):
    requests = defaultdict(list)
    for thread, start, end in _query(
        db, "SELECT thread_id, created_at, resolved_at FROM @runtime_requests"
    ):
        requests[thread].append((_ms(start), _ms(end) if end else float("inf")))
    return {thread: _merge(items) for thread, items in requests.items()}


def _merge(intervals):
    merged = []
    for a, b in sorted(intervals):
        if b <= a:
            continue
        if merged and a <= merged[-1][1]:
            merged[-1] = (merged[-1][0], max(b, merged[-1][1]))
        else:
            merged.append((a, b))
    return merged


SKILL_NAME = "coalesce(payload_json->>'$.input.id', payload_json->>'$.input.skill', payload_json->>'$.input.name')"


def _work(db, runs, ids, waits):
    intervals = defaultdict(list)
    skills = defaultdict(list)
    # Filter on indexed item metadata before extracting only timestamps and tool labels.
    for key, thread, provider, kind, start, end, tool, skill in _query(
        db,
        f"""
        SELECT run_id, thread_id, provider_thread_id, type,
               payload_json->>'$.startedAt', payload_json->>'$.completedAt',
               CASE WHEN type = 'dynamic_tool' THEN lower(payload_json->>'$.toolName') END,
               CASE WHEN type = 'dynamic_tool' AND lower(payload_json->>'$.toolName') = 'skill'
                    THEN {SKILL_NAME} END
        FROM @turn_items INDEXED BY @turn_items_fold_run_idx
        WHERE inline_work_output >= 0 AND run_id IN ({",".join("?" * len(ids))})
          AND type IN ({",".join("?" * len(TIMED_TYPES))})
          AND status IN ('completed','failed')
    """,
        (*ids, *TIMED_TYPES),
    ):
        run = runs[key]
        if tool == "skill" and isinstance(skill, str):
            skills[key].append((thread, skill, run.week))
        if thread != run.thread or provider != run.provider_thread:
            continue
        if kind == "dynamic_tool" and tool not in TIMED_TOOLS:
            continue
        if start and end:
            intervals[key].append((max(run.start, _ms(start)), min(run.end, _ms(end))))
    for key in ids:
        active = 0
        for a, b in _merge(intervals[key]):
            active += b - a
            for x, y in waits.get(runs[key].thread, ()):
                active -= max(0, min(y, b) - max(x, a))
        if active > 0:
            yield key, active, skills[key]


def _handoffs(db, rows, runs, measured, children):
    # Link against all runs, including unmeasured candidates that make a link ambiguous.
    matches = defaultdict(list)
    for key, thread, child, provider, start, end, raw in _query(
        db,
        """
        SELECT run_id, thread_id, child_thread_id, provider_thread_id, started_at,
               completed_at, payload_json->>'$.model'
        FROM @subagents WHERE origin = 'app_owned' AND status = 'completed'
    """,
    ):
        if key not in measured:
            continue
        candidates = []
        if thread == runs[key].thread and provider and start and end:
            a, b = _ms(start), _ms(end)
            candidates = [
                rid
                for rid, x, y in children.get(
                    (child, provider, MODELS.get(_base(raw))), ()
                )
                if a <= x <= y <= b
            ]
        if len(candidates) != 1:
            rows[measured[key]]["unresolved"] += 1
        else:
            matches[candidates[0]].append(key)

    pairs = defaultdict(Counter)
    for child, parents in matches.items():
        for parent in parents:
            week = measured[parent]
            if len(parents) != 1 or measured.get(child) != week:
                rows[week]["unresolved"] += 1
            elif runs[parent].model != runs[child].model:
                pairs[week][runs[parent].model, runs[child].model] += 1
    for week, counts in pairs.items():
        rows[week]["handoffs"] = [
            {"from": a, "to": b, "count": n} for (a, b), n in counts.items()
        ]


def _allocate(amounts):
    """Round once per model-week and award residual units to the largest remainders."""
    whole = [x // 1000 for x in amounts]
    extra = (sum(amounts) + 500) // 1000 - sum(whole)
    order = sorted(range(7), key=lambda day: amounts[day] % 1000, reverse=True)
    for day in order[:extra]:
        whole[day] += 1
    return whole


def _summarize(row, model, days):
    seconds = _allocate([day["ms"] for day in days])
    micros = _allocate([day["nanos"] for day in days])
    priced = sum(day["priced"] for day in days)
    row["models"][model] = dict(
        seconds=sum(seconds),
        runs=sum(day["runs"] for day in days),
        pricedRuns=priced,
        apiMicros=sum(micros) if priced else None,
    )
    for i, day in enumerate(row["daily"]):
        day["runs"] += days[i]["runs"]
        day["seconds"] += seconds[i]
        day["pricedRuns"] += days[i]["priced"]
        if days[i]["priced"]:
            day["apiMicros"] = (day["apiMicros"] or 0) + micros[i]


def usage(db, weeks, helpers=()):
    """Return public rows, private run-to-week membership, and unfiltered skill calls.

    Helpers add to usage only. Skill rankings and handoffs follow T3 runs.
    """
    rows = {}
    dates = {}
    for week in weeks:
        daily = [
            dict(completedRuns=0, runs=0, pricedRuns=0, seconds=0, apiMicros=None)
            for _ in range(7)
        ]
        rows[week] = dict(
            start=week,
            completedRuns=0,
            models={},
            handoffs=[],
            daily=daily,
            unresolved=0,
        )
        for day in range(7):
            dates[(date.fromisoformat(week) + timedelta(days=day)).isoformat()] = (
                week,
                day,
            )

    runs = {}
    children = defaultdict(list)
    for key, thread, provider, driver, status, start, end, raw in _query(
        db,
        """
        SELECT run_id, thread_id, provider_thread_id, provider, status, payload_json->>'$.startedAt',
               completed_at, payload_json->>'$.modelSelection.model' FROM @runs
    """,
    ):
        if not end:
            continue
        model = MODELS.get(_base(raw))
        if start and provider and model:
            a, b = _ms(start), _ms(end)
            children[thread, provider, model].append((key, a, b))
        if status != "completed" or (day_key := _utc_day(end)) not in dates:
            continue
        week, day = dates[day_key]
        rows[week]["completedRuns"] += 1
        rows[week]["daily"][day]["completedRuns"] += 1
        if start and provider and model and a < b:
            runs[key] = Run(thread, provider, driver, a, b, raw, model, week, day)

    waits = _waits(db)
    members = defaultdict(dict)
    totals = defaultdict(lambda: [Counter() for _ in range(7)])
    ids = list(runs)
    for offset in range(0, len(ids), 64):
        batch = ids[offset : offset + 64]
        prices = _prices(db, runs, batch)
        for key, active, skills in _work(db, runs, batch, waits):
            run = runs[key]
            members[run.week, run.model][key] = skills
            day = totals[run.week, run.model][run.day]
            day.update(runs=1, ms=active)
            if prices.get(key) is not None:
                day.update(priced=1, nanos=prices[key])

    for helper in helpers:
        week, day = dates[helper.day]
        rows[week]["completedRuns"] += 1
        rows[week]["daily"][day]["completedRuns"] += 1
        if (model := MODELS.get(_base(helper.raw))) and helper.ms > 0:
            totals[week, model][day].update(runs=1, ms=helper.ms)
            if helper.nanos is not None:
                totals[week, model][day].update(priced=1, nanos=helper.nanos)

    measured = {}
    calls = []
    for (week, model), days in totals.items():
        # Public v3 requires positive whole seconds per model. Keep completions
        # in the denominator if even the combined week rounds to zero.
        if sum(day["ms"] for day in days) < 500:
            continue
        _summarize(rows[week], model, days)
        for key, skills in members[week, model].items():
            measured[key] = week
            calls.extend(skills)

    for thread, name, end in _query(
        db,
        f"""
        SELECT thread_id, {SKILL_NAME}, payload_json->>'$.completedAt'
        FROM @turn_items INDEXED BY @turn_items_fold_run_idx
        WHERE inline_work_output >= 0 AND run_id IS NULL AND type = 'dynamic_tool'
          AND status IN ('completed','failed') AND lower(payload_json->>'$.toolName') = 'skill'
    """,
    ):
        if end and (day_key := _utc_day(end)) in dates and isinstance(name, str):
            calls.append((thread, name, dates[day_key][0]))

    _handoffs(db, rows, runs, measured, children)
    return list(rows.values()), measured, calls

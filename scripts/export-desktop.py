#!/usr/bin/env python3
"""Export 12 completed UTC weeks of combined foreground time. Run from the garden root
with Python 3.11+ and system timezone data. The host loader reads AW_DATA_DIR
(default: aw-data under --scripts-dir). Phone events are read from SQLite.
"""

import argparse
import io
import json
import os
import re
import sqlite3
import sys
from bisect import bisect_right
from collections import Counter, defaultdict
from contextlib import closing, redirect_stderr, redirect_stdout
from datetime import UTC, date, datetime, time, timedelta
from itertools import pairwise
from pathlib import Path
from tempfile import NamedTemporaryFile
from urllib.parse import urlparse

DAY = timedelta(days=1)
WEEK = 7 * DAY
HOUR = timedelta(hours=1)
PHONE_CHROME = ("other", None, "chrome")
LABELS = json.loads((Path(__file__).resolve().parents[1] / "lib/dashboard/foreground.json").read_text())
BROWSERS = {
    "chrome",
    "google chrome",
    "chromium",
    "brave",
    "brave browser",
    "firefox",
    "firefox developer edition",
    "safari",
    "arc",
    "zen",
    "zen browser",
    "msedge",
    "microsoft edge",
    "vivaldi",
    "opera",
    "librewolf",
    "brave-browser",
}


def browser_family(app):
    if app in ("firefox", "firefox developer edition", "zen", "zen browser", "librewolf"):
        return "firefox"
    return "safari" if app == "safari" else "chrome"


def classify(aw, bucket, data):
    if bucket.startswith("aw-watcher-afk_"):
        return ("awake", None, None) if data.get("status") == "not-afk" else None
    if bucket.startswith("aw-watcher-window_"):
        app = aw.normalize_app_name(data.get("app", ""))
        if app in aw.EXCLUDED_APPS:
            return None
        if app in aw.AI_CHAT_APPS:
            return "chat", aw.ai_chat_app_display_name(app), None
        if app in aw.PLANNING_APPS:
            return "plan", None, None
        if app in aw.TERMINAL_APPS or app == "wezterm-gui":
            tool = aw.detect_terminal_tool(data.get("title", ""))
            return "dev", tool if tool in LABELS["tools"] else "Terminal", None
        if app in aw.CODING_APPS:
            return "dev", aw.coding_app_display_name(app), None
        if app in BROWSERS:
            return "browser", browser_family(app), None
        return "other", None, None
    if bucket.startswith("aw-watcher-web-"):
        family = bucket.split("_", 1)[0].removeprefix("aw-watcher-web-")
        if not family:
            return None
        url = data.get("url")
        if not isinstance(url, str) or not url.strip():
            return "other", None, family
        try:
            parsed = urlparse(url)
            # urllib validates the port only on access. Keep classifier failures fatal.
            _ = parsed.port
        except ValueError:
            return "other", None, family
        chat = aw.match_ai_chat_site(parsed.hostname or "")
        if chat:
            return "chat", chat, family
        if aw.get_planning_site_name(url):
            return "plan", None, family
        tool = aw.get_browser_dev_tool_name(url, data.get("title") or "")
        if tool:
            return "dev", tool, family
        # An unrelated tab conflicts with simultaneous tool evidence in this browser.
        return "other", None, family
    return None


def desktop_labels(hosts):
    categories = defaultdict(set)
    for labels in hosts:
        if not labels["awake", None, None]:
            continue
        browsers = {name for category, name, _ in labels if category == "browser"}
        matched = set()
        for category, name, family in labels:
            if category in ("awake", "browser") or (family and family not in browsers):
                continue
            if family:
                matched.add(family)
            categories[category].add(name)
        if browsers - matched:
            categories["other"].add(None)
    return categories


def active_category(categories):
    # A span with contradictory foreground categories has no single attribution.
    if "other" in categories:
        return "other", None
    if "dev" in categories and ("plan" in categories or "chat" in categories):
        return "other", None
    for category, group, mixed, fallback in (
        ("chat", "chats", "Multiple chats", "Other chat"),
        ("dev", "tools", "Multiple tools", "Other tools"),
    ):
        if category in categories:
            names = categories[category]
            name = next(iter(names)) if len(names) == 1 else mixed
            return category, name if name in LABELS[group] else fallback
    return ("plan" if "plan" in categories else "other"), None


def phone_intervals(aw, db, begin):
    # Match the phone reducer's daily query window, including its final-event
    # fallback when the next signal is beyond the 61-minute margin.
    stop = begin + DAY
    margin = HOUR + timedelta(minutes=1)
    lower, upper = begin - margin, stop + margin
    # Use the index for a coarse date range. ISO strings with different
    # offsets must be filtered and ordered by instant, not by local time.
    rows = db.execute("""
        SELECT observed_at, event_type, payload_json FROM life_events
        WHERE source = 'phone' AND observed_at >= ? AND observed_at < ?
    """, ((lower - DAY).isoformat(), (upper + DAY).isoformat()))
    events = []
    for stamp, kind, payload in rows:
        instant = datetime.fromisoformat(stamp).astimezone(UTC)
        if lower <= instant < upper:
            events.append((instant, kind, payload))
    events.sort(key=lambda event: event[0])
    # Keep excluded events in the sequence: they still end the previous app.
    for i, (start, kind, raw) in enumerate(events):
        if kind != "app_foreground":
            continue
        data = json.loads(raw or "{}")
        app = aw.normalize_app_name(data.get("app") or "")
        package = (data.get("package") or "").lower()
        if (not app or app in ("system ui", "android system") or package == "com.android.systemui"
                or "launcher" in app or "launcher" in package):
            continue
        if i + 1 < len(events):
            end = min(events[i + 1][0], start + HOUR)
        else:
            end = start.replace(minute=0, second=0, microsecond=0) + HOUR
        start, end = max(begin, start), min(stop, end)
        if start >= end:
            continue
        if app == "chrome":
            yield start, end, PHONE_CHROME
        elif app in aw.AI_CHAT_APPS or app in aw.PHONE_PLANNING_APPS:
            yield start, end, ("chat", aw.ai_chat_app_display_name(app), None)
        else:
            category = aw.phone_app_category(data["app"])
            if category == "coding":
                name = {"github": "GitHub", "termius": "Termius"}.get(app, aw.coding_app_display_name(app))
                yield start, end, ("dev", name, None)
            else:
                yield start, end, ("plan" if category == "planning" else "other", None, None)


def history_stamp(value):
    # fromisoformat also accepts arbitrary separators and normalizes +00:60.
    if not re.fullmatch(r"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,6})?(?:Z|[+-]\d\d:[0-5]\d)", value):
        raise ValueError
    return datetime.fromisoformat(value).astimezone(UTC)


def read_history(path):
    """Read a frozen set of disjoint half-open windows, never infer new ones."""
    try:
        raw = json.loads(path.read_text())
    except FileNotFoundError:
        return (), 0
    share = raw["share"]
    if type(share) not in (float, int) or not 0 < share <= 1 or not isinstance(raw["intervals"], list):
        raise ValueError
    edges = []
    for pair in raw["intervals"]:
        if not isinstance(pair, list) or len(pair) != 2:
            raise ValueError
        a, b = map(history_stamp, pair)
        if a >= b or (edges and a < edges[-1]):
            raise ValueError
        edges.extend((a, b))
    return edges, share


def historical_seconds(history, start, end):
    edges, share = history
    # Skip pairs ending at or before start. Never split a measured span.
    i = bisect_right(edges, start) // 2 * 2
    overlap = timedelta()
    while i < len(edges) and edges[i] < end:
        overlap += min(end, edges[i + 1]) - max(start, edges[i])
        i += 2
    return overlap.total_seconds() * share


def reduce_week(aw, load, begin, db, history):
    stop = begin + WEEK
    # Pad the host's date query for sessions crossing midnight, then clip in UTC.
    table = load((begin - 2 * DAY).date(), (stop + DAY).date())
    changes = defaultdict(list)
    for buckets in table.values():
        for bucket, events in buckets.items():
            host = aw.extract_host_from_bucket(bucket)
            if not host:
                continue
            for event in events:
                start, end = aw.get_event_time_range(event)
                start = max(start.astimezone(UTC), begin)
                end = min(end.astimezone(UTC), stop)
                if start >= end:
                    continue
                label = classify(aw, bucket, event["data"])
                if label:
                    changes[start].append((host, label, 1))
                    changes[end].append((host, label, -1))

    for day in range(7):
        for start, end, label in phone_intervals(aw, db, begin + day * DAY):
            changes[start].append((None, label, 1))
            changes[end].append((None, label, -1))

    # Sweep disjoint spans, including at UTC midnight. Each instant counts once.
    boundaries = {begin + n * DAY for n in range(8)}
    estimates = Counter()
    state = defaultdict(Counter)
    phone = Counter()
    sources = defaultdict(set)
    days = defaultdict(Counter)
    details = defaultdict(Counter)
    for start, end in pairwise(sorted(boundaries.union(changes))):
        for host, label, delta in changes[start]:
            labels = phone if host is None else state[host]
            labels[label] += delta
            if not labels[label]:
                del labels[label]
        categories = desktop_labels(state.values())
        if categories:
            sources[start.date()].add("desktop")
        for category, name, _ in phone:
            sources[start.date()].add("phone")
            categories[category].add(name)
        if categories:
            category, name = active_category(categories)
            duration = (end - start).total_seconds()
            # A historical window is not itself foreground evidence. Even an
            # awake desktop with no identified foreground app vetoes the estimate.
            if phone[PHONE_CHROME] and not any(host["awake", None, None] for host in state.values()):
                estimates[start.date()] += historical_seconds(history, start, end)
            days[start.date()][category] += duration
            if name:
                details[start.date(), category][name] += duration

    for day, counts in days.items():
        def breakdown(category):
            return [
                {"name": name, "seconds": round(seconds, 3)}
                for name, seconds in sorted(details[day, category].items())
            ]

        if estimates[day]:
            details[day, "dev"]["T3 Code"] += estimates[day]
        totals = {
            "dev_time": counts["dev"] + estimates[day],
            "planning_time": counts["plan"] + counts["chat"],
            "ai_chat_time": counts["chat"],
            "total_active_time": sum(counts.values()),
        }
        yield {
            "period": {"type": "daily", "start_date": day.isoformat()},
            "partial": len(sources[day]) < 2,
            "dev_tools_breakdown": breakdown("dev"),
            "ai_chats_breakdown": breakdown("chat"),
            "summary": {
                key: {"seconds": round(value, 3)} for key, value in totals.items()
            },
        }


def read_activity(scripts, through, phone_db, history):
    for name in ("aw_common.py", "aw_analytics_export.py"):
        if not (scripts / name).is_file():
            raise FileNotFoundError
    sys.dont_write_bytecode = True
    sys.path.insert(0, str(scripts.resolve()))
    os.environ["TARGET_TZ"] = "UTC"
    import aw_common as aw
    from aw_analytics_export import load_aw_data_for_date_range

    # The loader's glob treats an inaccessible source directory as empty.
    with os.scandir(aw.AW_DATA_DIR):
        pass
    end = datetime.combine(through, time.min, UTC)
    with closing(sqlite3.connect(phone_db.resolve().as_uri() + "?mode=ro", uri=True)) as db:
        return [
            row
            for weeks_ago in range(12, 0, -1)
            for row in reduce_week(aw, load_aw_data_for_date_range, end - weeks_ago * WEEK, db, history)
        ]


def write_export(output, payload):
    output.parent.mkdir(parents=True, exist_ok=True)
    temp = NamedTemporaryFile(dir=output.parent, suffix=".json", mode="w", delete=False)
    try:
        with temp:
            json.dump(payload, temp, allow_nan=False)
            temp.write("\n")
        os.replace(temp.name, output)
    except BaseException:
        Path(temp.name).unlink(missing_ok=True)
        raise


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--phone-db", type=Path,
        default=Path.home() / ".local/state/personal-telegram-bot/life_events.sqlite3",
    )
    parser.add_argument(
        "--scripts-dir",
        required=True,
        type=Path,
        help="host directory containing aw_common.py and aw_analytics_export.py",
    )
    parser.add_argument(
        "--through",
        metavar="YYYY-MM-DD",
        help="exclusive UTC Monday (default: this Monday)",
    )
    parser.add_argument(
        "--output",
        type=Path,
        default=Path("data/desktop.json"),
        help="destination (default: data/desktop.json)",
    )
    args = parser.parse_args()
    if args.output.name == "t3-history.json":
        parser.error("t3-history.json is reserved for private input")
    today = datetime.now(UTC).date()
    through = today - today.weekday() * DAY
    if args.through is not None:
        try:
            through = date.fromisoformat(args.through)
        except ValueError:
            parser.error("--through must be YYYY-MM-DD")
        if through.isoformat() != args.through or through.weekday() or through > today:
            parser.error(
                "--through must be a UTC Monday no later than today (YYYY-MM-DD)"
            )

    # The host loader prints file errors and continues. Reject partial results
    # without exposing paths, titles, or other source details in scheduled logs.
    diagnostics = io.StringIO()
    try:
        with redirect_stdout(diagnostics), redirect_stderr(diagnostics):
            history = read_history(args.output.with_name("t3-history.json"))
            daily = read_activity(args.scripts_dir, through, args.phone_db, history)
        if diagnostics.tell():
            raise ValueError
    except Exception:
        sys.exit("Activity export failed: check host scripts, ActivityWatch, phone input and history.")

    try:
        write_export(
            args.output,
            {
                "version": 2,
                "timezone": "UTC",
                "through": through.isoformat(),
                "daily": daily,
            },
        )
    except OSError:
        sys.exit("Desktop export failed: check output directory and permissions.")


if __name__ == "__main__":
    main()

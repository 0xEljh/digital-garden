#!/usr/bin/env python3
"""Export 12 completed UTC weeks of desktop durations. Run from the garden root
with Python 3.11+ and system timezone data. The host loader reads AW_DATA_DIR
(default: aw-data under --scripts-dir). No phone summaries are loaded.
"""

import argparse
import io
import json
import os
import sys
from collections import Counter, defaultdict
from contextlib import redirect_stderr, redirect_stdout
from datetime import UTC, date, datetime, time, timedelta
from itertools import pairwise
from pathlib import Path
from tempfile import NamedTemporaryFile
from urllib.parse import urlparse

DAY = timedelta(days=1)
WEEK = 7 * DAY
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


def classify(aw, bucket, data):
    if bucket.startswith("aw-watcher-afk_"):
        return "awake" if data.get("status") == "not-afk" else None
    if bucket.startswith("aw-watcher-window_"):
        app = aw.normalize_app_name(data.get("app", ""))
        if app in aw.EXCLUDED_APPS:
            return None
        if app in aw.AI_CHAT_APPS:
            return "chat"
        if app in aw.PLANNING_APPS:
            return "plan"
        if app in aw.TERMINAL_APPS or app in aw.CODING_APPS:
            return "dev"
        return "browser" if app in BROWSERS else "other"
    if bucket.startswith("aw-watcher-web"):
        url = data.get("url", "")
        if aw.match_ai_chat_site(urlparse(url).hostname or ""):
            return "web-chat"
        if aw.get_planning_site_name(url):
            return "web-plan"
        if aw.get_browser_dev_tool_name(url, data.get("title", "")):
            return "web-dev"
    return None


def active_category(hosts):
    categories = set()
    for labels in hosts:
        if not labels["awake"]:
            continue
        categories.update(
            k for k in ("dev", "plan", "chat", "other", "browser") if labels[k]
        )
        if labels["browser"]:
            categories.update(k for k in ("dev", "plan", "chat") if labels["web-" + k])
    if not categories:
        return None
    # Count a span only once. Conflicting Dev and Design evidence stays unassigned.
    if "dev" in categories and categories.intersection(("plan", "chat")):
        return "other"
    return next((k for k in ("chat", "plan", "dev") if k in categories), "other")


def reduce_week(aw, load, begin):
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

    # Split at UTC day boundaries even when the foreground does not change.
    boundaries = {begin + n * DAY for n in range(8)}
    state = defaultdict(Counter)
    days = defaultdict(Counter)
    for start, end in pairwise(sorted(boundaries.union(changes))):
        for host, label, delta in changes[start]:
            state[host][label] += delta
        category = active_category(state.values())
        if category:
            days[start.date()][category] += (end - start).total_seconds()

    for day, counts in days.items():
        totals = {
            "dev_time": counts["dev"],
            "planning_time": counts["plan"] + counts["chat"],
            "ai_chat_time": counts["chat"],
            "total_active_time": sum(counts.values()),
        }
        yield {
            "period": {"type": "daily", "start_date": day.isoformat()},
            "summary": {
                key: {"seconds": round(value, 3)} for key, value in totals.items()
            },
        }


def read_desktop(scripts, through):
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
    return [
        row
        for weeks_ago in range(12, 0, -1)
        for row in reduce_week(aw, load_aw_data_for_date_range, end - weeks_ago * WEEK)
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
            daily = read_desktop(args.scripts_dir, through)
        if diagnostics.tell():
            raise ValueError
    except Exception:
        sys.exit("Desktop export failed: check host scripts and ActivityWatch input.")

    try:
        write_export(
            args.output,
            {
                "version": 1,
                "timezone": "UTC",
                "through": through.isoformat(),
                "daily": daily,
            },
        )
    except OSError:
        sys.exit("Desktop export failed: check output directory and permissions.")


if __name__ == "__main__":
    main()

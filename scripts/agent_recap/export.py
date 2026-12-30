"""Rebuild completed UTC weeks locally. Only validated aggregates cross SSH."""

import argparse
import json
import os
import shlex
import sqlite3
import subprocess
import sys
from collections import Counter
from contextlib import closing
from datetime import UTC, date, datetime, timedelta
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
HOME = Path.home()
STATE = HOME / ".local/state/digital-garden/agent-recap"
FIRST = date(2026, 10, 19)
WEEK = timedelta(weeks=1)


def window(today):
    end = today - timedelta(days=today.weekday())
    return [
        start.isoformat()
        for i in range(12, 0, -1)
        if (start := end - i * WEEK) >= FIRST
    ]


def check_source(db, weeks, rows, helpers=()):
    if [row["start"] for row in rows] != weeks:
        raise ValueError("Unexpected report window")
    through = (date.fromisoformat(weeks[-1]) + WEEK).isoformat()
    completed = {}
    for week, count, missing in db.execute(
        """SELECT date(r.completed_at,'weekday 0','-6 days'), count(*),
                  sum(t.thread_id IS NULL OR NOT EXISTS (
                      SELECT 1 FROM orchestration_v2_projection_turn_items i
                      WHERE i.run_id = r.run_id
                  ))
           FROM orchestration_v2_projection_runs r
           LEFT JOIN orchestration_v2_projection_threads t ON t.thread_id = r.thread_id
           WHERE r.status='completed' AND date(r.completed_at) >= ? AND date(r.completed_at) < ?
           GROUP BY 1""",
        (weeks[0], through),
    ):
        if missing:
            raise ValueError(
                f"{week}: {missing} completions missing threads or turn items"
            )
        completed[week] = count
    helped = Counter(helper.week for helper in helpers)
    if any(
        row["completedRuns"] != completed.get(row["start"], 0) + helped[row["start"]]
        for row in rows
    ):
        raise ValueError("Incomplete agent projection")
    if (
        not rows[-1]["completedRuns"]
        and not db.execute(
            "SELECT 1 FROM orchestration_v2_projection_runs WHERE date(requested_at) >= ? LIMIT 1",
            (through,),
        ).fetchone()
    ):
        raise ValueError("No evidence that the idle week has ended in the source")


def project(weeks):
    from helpers import helpers
    from skills import rankings
    from usage import usage

    t3 = HOME / ".t3/userdata/statev2.sqlite"
    oc = HOME / ".local/share/opencode/opencode.db"
    with closing(sqlite3.connect(t3.as_uri() + "?mode=ro", uri=True, timeout=30)) as db:
        db.execute("ATTACH DATABASE ? AS oc", (oc.as_uri() + "?mode=ro",))
        db.execute("PRAGMA query_only=ON")
        db.execute("PRAGMA temp_store=MEMORY")
        db.execute("BEGIN")
        # Pin both snapshots before scanning. A missing store is not an idle week.
        if not db.execute(
            "SELECT 1 FROM orchestration_v2_projection_runs, oc.session_v2 LIMIT 1"
        ).fetchone():
            raise ValueError("Empty source database")
        native = helpers(db, HOME / ".claude/projects", weeks)
        rows, measured, calls = usage(db, weeks, native)
        check_source(db, weeks, rows, native)
        counts = rankings(db, weeks, measured, calls)
        for row in rows:
            row.update(counts[row["start"]])
    return {"version": 3, "weeks": rows}


def validate(report):
    return subprocess.run(
        [
            "bun",
            "-e",
            """
          import {parseWeeks, agentReportVersion} from './lib/dashboard/agents.ts';
          const weeks = parseWeeks(await Bun.stdin.json());
          console.log(JSON.stringify({version: agentReportVersion, weeks}));
        """,
        ],
        cwd=ROOT,
        input=json.dumps(report, allow_nan=False),
        text=True,
        stdout=subprocess.PIPE,
        check=True,
    ).stdout


def publish(data):
    receiver = (HERE / "receive.js").read_text()
    command = (
        "cd digital-garden && flock -w 30 data/.agent-recap.lock bun -e "
        + shlex.quote(receiver)
    )
    subprocess.run(
        [
            "ssh",
            "-o",
            "BatchMode=yes",
            "-o",
            "ConnectTimeout=20",
            "sleeper-service",
            command,
        ],
        input=data,
        text=True,
        timeout=120,
        check=True,
    )


def main():
    os.umask(0o077)
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument(
        "--publish", action="store_true", help="send even if already delivered"
    )
    mode.add_argument("--scheduled", action="store_true", help="send if due")
    mode.add_argument(
        "--through",
        type=date.fromisoformat,
        help="local replay ending before this Monday",
    )
    args = parser.parse_args()
    today = datetime.now(UTC).date()
    if args.through and (
        args.through.weekday() or args.through > today or args.through <= FIRST
    ):
        parser.error("expected a past or current UTC Monday after the first week")
    weeks = window(args.through or today)
    marker = STATE / "published-week"
    if args.scheduled and marker.exists() and marker.read_text().strip() == weeks[-1]:
        return
    print(
        f"Projecting {len(weeks)} weeks, latest starts {weeks[-1]} UTC",
        file=sys.stderr,
        flush=True,
    )
    data = validate(project(weeks))
    if not (args.publish or args.scheduled):
        sys.stdout.write(data)
        return
    publish(data)
    STATE.mkdir(parents=True, exist_ok=True)
    marker.write_text(weeks[-1] + "\n")


if __name__ == "__main__":
    main()

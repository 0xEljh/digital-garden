import json
import sqlite3
import subprocess
import tempfile
import unittest
from datetime import UTC, date, datetime
from pathlib import Path

from export import check_source, window


class ExportTest(unittest.TestCase):
    def test_reject_incomplete_sources_before_sending(self):
        db = sqlite3.connect(":memory:")
        self.addCleanup(db.close)
        db.executescript("""
            CREATE TABLE orchestration_v2_projection_runs
                (run_id,thread_id,status,completed_at,requested_at);
            CREATE TABLE orchestration_v2_projection_threads (thread_id);
            CREATE TABLE orchestration_v2_projection_turn_items (run_id);
            INSERT INTO orchestration_v2_projection_runs
                VALUES ('a','b','completed','2026-12-28T00:59:59+01:00','2026-12-27');
        """)
        weeks = ["2026-12-21"]
        rows = [dict(start=weeks[0], completedRuns=1)]
        for table, key in [("threads", "b"), ("turn_items", "a")]:
            with self.assertRaises(ValueError):
                check_source(db, weeks, rows)
            db.execute(
                f"INSERT INTO orchestration_v2_projection_{table} VALUES (?)", (key,)
            )
        check_source(db, weeks, rows)
        db.execute("DELETE FROM orchestration_v2_projection_runs")
        rows[0]["completedRuns"] = 0
        with self.assertRaises(ValueError):
            check_source(db, weeks, rows)
        db.execute(
            "INSERT INTO orchestration_v2_projection_runs (requested_at) VALUES ('2026-12-28')"
        )
        check_source(db, weeks, rows)

    def test_completed_weeks_roll_at_midnight_utc(self):
        self.assertEqual(window(date(2027, 1, 3))[-1], "2026-12-21")
        self.assertEqual(window(date(2027, 1, 4))[-1], "2026-12-28")
        self.assertEqual(window(date(2027, 1, 18))[0], "2026-10-26")

    def test_receiver_preserves_last_good_data(self):
        root = Path(__file__).resolve().parents[2]
        script = Path(__file__).with_name("receive.js").read_text()
        starts = window(datetime.now(UTC).date())
        day = dict(completedRuns=1, runs=1, seconds=60, pricedRuns=1, apiMicros=10)
        week = dict(
            completedRuns=7,
            models={
                "GPT-6.3 Astra": dict(runs=7, seconds=420, pricedRuns=7, apiMicros=70)
            },
            daily=[day] * 7,
            handoffs=[],
            unresolved=0,
            agentSkills={},
            userSkills={},
            returningAgents={},
        )
        report = dict(version=3, weeks=[dict(start=s, **week) for s in starts])
        with tempfile.TemporaryDirectory() as tmp:
            (Path(tmp) / "lib").symlink_to(root / "lib")
            output = Path(tmp) / "data/dashboard.json"
            output.parent.mkdir()

            def deliver(value):
                return subprocess.run(
                    ["bun", "-e", script],
                    cwd=tmp,
                    input=json.dumps(value),
                    text=True,
                    capture_output=True,
                )

            output.write_text(json.dumps(dict(version=3, weeks=report["weeks"][:-1])))
            result = deliver(report)
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertEqual(json.loads(output.read_text()), report)
            original = output.read_bytes()
            idle = dict(
                completedRuns=0, runs=0, seconds=0, pricedRuns=0, apiMicros=None
            )
            for bad in (
                report["weeks"][:-1],
                report["weeks"][1:],
                [*report["weeks"][:-1], dict(report["weeks"][-1], private="hidden")],
                [
                    *report["weeks"][:-1],
                    dict(
                        report["weeks"][-1],
                        completedRuns=0,
                        models={},
                        daily=[idle] * 7,
                    ),
                ],
            ):
                self.assertNotEqual(deliver(dict(version=3, weeks=bad)).returncode, 0)
                self.assertEqual(output.read_bytes(), original)
            self.assertEqual(deliver(report).returncode, 0)
            self.assertEqual(output.read_bytes(), original)

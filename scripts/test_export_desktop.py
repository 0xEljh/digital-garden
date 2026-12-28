"""Run with python3 scripts/test_export_desktop.py. All input is synthetic."""

import json
import subprocess
import sys
import tempfile
import unittest
from datetime import UTC, datetime, timedelta
from pathlib import Path

EXPORTER = Path(__file__).resolve().with_name("export-desktop.py")

COMMON = """
from datetime import datetime, timedelta

AW_DATA_DIR = "."
EXCLUDED_APPS = {"lock"}
AI_CHAT_APPS = {"chat"}
PLANNING_APPS = {"plan"}
TERMINAL_APPS = {"shell"}
CODING_APPS = {"editor"}
normalize_app_name = str.lower
extract_host_from_bucket = lambda bucket: bucket.split("_", 1)[1]
match_ai_chat_site = lambda domain: domain == "chat.invalid"
get_planning_site_name = lambda url: url == "https://plan.invalid"
get_browser_dev_tool_name = lambda url, title: title == "private editor"

def get_event_time_range(event):
    start = datetime.fromisoformat(event["timestamp"])
    return start, start + timedelta(seconds=event["duration"])
"""

LOADER = """
import json
from pathlib import Path

def load_aw_data_for_date_range(start, end):
    return {"day": json.loads(Path("events.json").read_text())}
"""


def event(start, seconds, **data):
    return {"timestamp": start, "duration": seconds, "data": data}


def row(day, dev, planning, chat, total):
    return {
        "period": {"type": "daily", "start_date": day},
        "summary": {
            "dev_time": {"seconds": dev},
            "planning_time": {"seconds": planning},
            "ai_chat_time": {"seconds": chat},
            "total_active_time": {"seconds": total},
        },
    }


class DesktopExport(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        (self.root / "aw_common.py").write_text(COMMON)
        self.loader = self.root / "aw_analytics_export.py"
        self.loader.write_text(LOADER)
        self.output = self.root / "data" / "desktop.json"

    def export(self, buckets, *args, through="2025-03-31"):
        (self.root / "events.json").write_text(json.dumps(buckets))
        return subprocess.run(
            [sys.executable, "-I", "-B", str(EXPORTER), "--scripts-dir", ".", *args]
            + (["--through", through] if through else []),
            cwd=self.root,
            capture_output=True,
            text=True,
        )

    def test_only_observed_days_inside_twelve_utc_weeks(self):
        starts = [
            "2025-01-05T23:59:58Z",  # straddles the start
            "2025-01-13T07:59:58+08:00",  # straddles two UTC weeks
            "2025-02-05T23:59:58Z",  # straddles two days in one week
            "2025-03-30T23:59:58Z",  # straddles the exclusive end
        ]
        result = self.export(
            {
                "aw-watcher-window_a": [event(t, 4.125, app="Editor") for t in starts],
                "aw-watcher-afk_a": [event(t, 5, status="not-afk") for t in starts],
            }
        )
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(
            json.loads(self.output.read_text()),
            {
                "version": 1,
                "timezone": "UTC",
                "through": "2025-03-31",
                "daily": [
                    row("2025-01-06", 2.125, 0, 0, 2.125),
                    row("2025-01-12", 2, 0, 0, 2),
                    row("2025-01-13", 2.125, 0, 0, 2.125),
                    row("2025-02-05", 2, 0, 0, 2),
                    row("2025-02-06", 2.125, 0, 0, 2.125),
                    row("2025-03-30", 2, 0, 0, 2),
                ],
            },
        )

    def test_union_after_same_host_intersection_and_conflicts_count_as_other(self):
        t = "2025-03-21T00:00:00Z"
        result = self.export(
            {
                "aw-watcher-window_a": [event(t, 30, app="shell")] * 2,
                "aw-watcher-afk_a": [event(t, 60, status="not-afk")],
                "aw-watcher-window_b": [
                    event(t, 50, app="plan"),
                    event("2025-03-21T00:00:50Z", 50, app="chat"),
                ],
                "aw-watcher-afk_b": [
                    event("2025-03-21T00:00:20Z", 60, status="not-afk")
                ],
                "aw-watcher-window_c": [event(t, 100, app="editor")],
                "aw-watcher-afk_c": [event(t, 100, status="afk")],
                "aw-watcher-afk_d": [event(t, 100, status="not-afk")],
                "aw-watcher-android_d": [event(t, 100, app="chat")],
            },
            "--output",
            "custom.json",
        )
        self.assertEqual(result.returncode, 0, result.stderr)
        daily = json.loads((self.root / "custom.json").read_text())["daily"]
        self.assertEqual(daily, [row("2025-03-21", 20, 50, 30, 80)])
        self.assertFalse(self.output.exists())

    def test_web_labels_require_same_host_foreground_browser(self):
        t = "2025-02-02T00:00:00Z"
        result = self.export(
            {
                "aw-watcher-afk_a": [event(t, 60, status="not-afk")],
                "aw-watcher-window_a": [
                    event(t, 40, app="Firefox"),
                    event("2025-02-02T00:00:40Z", 10, app="private"),
                    event("2025-02-02T00:00:50Z", 10, app="lock"),
                ],
                "aw-watcher-web-firefox_a": [
                    event(t, 10, url="https://chat.invalid/private"),
                    event("2025-02-02T00:00:10Z", 10, title="private editor"),
                    event("2025-02-02T00:00:20Z", 10, url="https://plan.invalid"),
                    event("2025-02-02T00:00:40Z", 20, url="https://chat.invalid"),
                ],
                "aw-watcher-web_b": [event(t, 60, url="https://chat.invalid")],
            }
        )
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(
            json.loads(self.output.read_text())["daily"],
            [
                row("2025-02-02", 10, 20, 10, 50),
            ],
        )
        self.assertNotIn("private", result.stdout + result.stderr)

    def test_default_cutoff_and_invalid_overrides(self):
        today = datetime.now(UTC).date()
        monday = today - timedelta(days=today.weekday())
        result = self.export({}, through=None)
        self.assertEqual(result.returncode, 0, result.stderr)
        previous = self.output.read_text()
        self.assertEqual(json.loads(previous)["through"], monday.isoformat())
        for invalid in (
            "2025-03-30",
            "20250331",
            (monday + timedelta(weeks=1)).isoformat(),
        ):
            with self.subTest(invalid=invalid):
                self.assertNotEqual(self.export({}, through=invalid).returncode, 0)
                self.assertEqual(self.output.read_text(), previous)

    def test_source_failures_preserve_previous_file_and_redact_diagnostics(self):
        self.output.parent.mkdir()
        self.output.write_text("previous")
        for failure in (
            'print("private source path")',
            'import sys; print("private event", file=sys.stderr)',
            'raise ValueError("private title")',
        ):
            with self.subTest(failure=failure):
                self.loader.write_text(
                    f"def load_aw_data_for_date_range(start, end):\n    {failure}\n    return {{}}\n"
                )
                result = self.export({})
                self.assertEqual(result.returncode, 1)
                self.assertNotIn("private", result.stdout + result.stderr)
                self.assertEqual(self.output.read_text(), "previous")

    def test_failed_replace_cleans_up_private_temporary_file(self):
        self.output.mkdir(parents=True)
        result = self.export({})
        self.assertEqual(result.returncode, 1)
        self.assertTrue(self.output.is_dir())
        self.assertEqual(list(self.output.parent.iterdir()), [self.output])


if __name__ == "__main__":
    unittest.main()

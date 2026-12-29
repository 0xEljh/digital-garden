"""Run with python3 scripts/test_export_desktop.py. All input is synthetic."""

import json
import sqlite3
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
CODING_APPS = {"editor", "t3 code", "t3 code (alpha)"}
normalize_app_name = str.lower
extract_host_from_bucket = lambda bucket: bucket.split("_", 1)[1]
match_ai_chat_site = {"chat.invalid": "Claude", "t3.chat": "T3"}.get
ai_chat_app_display_name = lambda app: "ChatGPT"
coding_app_display_name = lambda app: "Editor" if app == "editor" else "T3 Code"
detect_terminal_tool = lambda title: None
PHONE_PLANNING_APPS = set()
phone_app_category = lambda app: "coding" if app == "GitHub" or app.lower() in CODING_APPS else None
get_planning_site_name = lambda url: url == "https://plan.invalid"
get_browser_dev_tool_name = lambda url, title: "T3 Code" if url.startswith("https://code.invalid:9443/") else None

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


def row(day, dev, planning, chat, total, tool="Editor", service="ChatGPT", partial=True):
    return {
        "partial": partial,
        "period": {"type": "daily", "start_date": day},
        "dev_tools_breakdown": [{"name": tool, "seconds": dev}] if dev else [],
        "ai_chats_breakdown": [{"name": service, "seconds": chat}] if chat else [],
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
        with sqlite3.connect(self.root / "phone.db") as db:
            db.execute("CREATE TABLE life_events (source, observed_at, event_type, payload_json)")

    def export(self, buckets, *args, through="2025-03-31"):
        (self.root / "events.json").write_text(json.dumps(buckets))
        return subprocess.run(
            [sys.executable, "-I", "-B", str(EXPORTER), "--scripts-dir", ".", "--phone-db", "phone.db", *args]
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
                "version": 2,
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
        self.assertEqual(daily, [row("2025-03-21", 20, 50, 30, 80, "Terminal")])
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
                    event("2025-02-02T00:00:10Z", 10, url="https://code.invalid:9443/private"),
                    event("2025-02-02T00:00:20Z", 10, url="https://plan.invalid"),
                    event("2025-02-02T00:00:40Z", 20, url="https://chat.invalid"),
                ],
                "aw-watcher-web-firefox_b": [event(t, 60, url="https://chat.invalid")],
                "aw-watcher-web-chrome_a": [event(t, 60, url="https://code.invalid:9443/private")],
            }
        )
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(
            json.loads(self.output.read_text())["daily"],
            [
                row("2025-02-02", 10, 20, 10, 50, "T3 Code", "Claude"),
            ],
        )
        self.assertNotIn("private", result.stdout + result.stderr)

    def test_competing_tab_conflicts_only_in_the_foreground_browser(self):
        t = "2025-02-02T00:00:00Z"
        for url in ("https://other.invalid/private", "https://[malformed", "https://t3.chat:bad/", 123):
            with self.subTest(url=url):
                result = self.export({
                    "aw-watcher-afk_a": [event(t, 60, status="not-afk")],
                    "aw-watcher-window_a": [event(t, 60, app="Zen")],
                    "aw-watcher-web-firefox_a": [
                        event(t, 40, url="https://code.invalid:9443/private/thread"),
                        event(t, 10, url=url),
                        event("2025-02-02T00:00:40Z", 20, url="https://t3.chat/"),
                    ],
                    "aw-watcher-web-chrome_a": [event(t, 60, url=url)],
                })
                self.assertEqual(result.returncode, 0, result.stderr)
                self.assertEqual(json.loads(self.output.read_text())["daily"],
                                 [row("2025-02-02", 30, 20, 20, 60, "T3 Code", "T3")])

    def test_phone_chrome_ends_t3_app_even_after_web_app_launch(self):
        with sqlite3.connect(self.root / "phone.db") as db:
            db.executemany("INSERT INTO life_events VALUES ('phone', ?, 'app_foreground', ?)", [
                (f"2025-02-02T00:00:{second:02}Z", json.dumps({"app": app, "package": package}))
                for second, app, package in [
                    (0, "T3 Code (Alpha)", "org.chromium.webapk.example"),
                    (1, "Chrome", "com.android.chrome"),
                    (40, "T3 Code", "org.chromium.webapk.example"),
                    (50, "Launcher", "launcher"),
                ]
            ])
        result = self.export({})
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(json.loads(self.output.read_text())["daily"],
                         [row("2025-02-02", 11, 0, 0, 50, "T3 Code")])

    def test_private_history_only_reassigns_uncontested_phone_chrome(self):
        self.output.parent.mkdir()
        (self.output.parent / "t3-history.json").write_text(json.dumps({
            "share": 0.8,
            "intervals": [["2025-02-03T07:59:55+08:00", "2025-02-03T00:00:30Z"]],
        }))
        with sqlite3.connect(self.root / "phone.db") as db:
            db.executemany("INSERT INTO life_events VALUES ('phone', ?, 'app_foreground', ?)", [
                (f"2025-02-{stamp}Z", json.dumps({"app": app}))
                for stamp, app in [
                    ("02T23:59:50", "Chrome"), ("03T00:00:10", "T3 Code"),
                    ("03T00:00:12", "Other"), ("03T00:00:20", "Chrome"),
                    ("03T00:00:40", "Launcher"),
                ]
            ])
        result = self.export({
            "aw-watcher-afk_a": [event("2025-02-03T00:00:05Z", 5, status="not-afk")],
        })
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(json.loads(self.output.read_text()), {
            "version": 2, "timezone": "UTC", "through": "2025-03-31",
            "daily": [
                row("2025-02-02", 4, 0, 0, 10, "T3 Code"),
                row("2025-02-03", 14, 0, 0, 40, "T3 Code"),
            ],
        })

    def test_invalid_history_preserves_previous_report(self):
        self.output.parent.mkdir()
        self.output.write_text("previous")
        interval = ["2025-02-02T00:00:00Z", "2025-02-02T00:00:05Z"]
        for share, intervals in [
            (1.1, [interval]), (0.8, [interval, interval]),
            (1, [dict.fromkeys(interval, False)]),
            (1, [[interval[0].replace("T", "!"), interval[1]]]),
            (1, [[interval[0].replace("Z", "+00:60"), interval[1]]]),
        ]:
            (self.output.parent / "t3-history.json").write_text(json.dumps({
                "share": share, "intervals": intervals,
            }))
            result = self.export({})
            self.assertEqual(result.returncode, 1)
            self.assertEqual(self.output.read_text(), "previous")

    def test_history_cannot_change_rounding_of_unrelated_time(self):
        with sqlite3.connect(self.root / "phone.db") as db:
            db.executemany("INSERT INTO life_events VALUES ('phone', ?, 'app_foreground', ?)", [
                ("2025-02-04T00:00:00Z", '{"app":"chat"}'),
                ("2025-02-04T00:00:01.003500Z", '{"app":"Launcher"}'),
            ])
        self.assertEqual(self.export({}).returncode, 0)
        measured = self.output.read_bytes()
        (self.output.parent / "t3-history.json").write_text(json.dumps({
            "share": 1, "intervals": [["2025-02-04T00:00:00.250Z", "2025-02-04T00:00:10Z"]],
        }))
        self.assertEqual(self.export({}).returncode, 0)
        self.assertEqual(self.output.read_bytes(), measured)

    def test_phone_union_across_hour_and_week_with_conflicting_categories(self):
        with sqlite3.connect(self.root / "phone.db") as db:
            db.executemany("INSERT INTO life_events VALUES ('phone', ?, ?, ?)", [
                (f"2025-02-{stamp}+00:00", "app_foreground" if app else "screen_off", json.dumps({"app": app}))
                for stamp, app in [
                    ("02T21:00:00", "GitHub"), ("02T22:30:00", "System UI"),
                    ("02T23:10:00", "chat"), ("02T23:20:00", "Launcher"),
                    ("02T23:50:00", "GitHub"), ("03T00:10:00", None),
                    ("03T01:55:00", "chat"),
                ]
            ])
        t = "2025-02-02T23:00:00Z"
        result = self.export({
            "aw-watcher-window_a": [event(t, 3000, app="wezterm-gui")],
            "aw-watcher-afk_a": [event(t, 3600, status="not-afk")],
        })
        self.assertEqual(result.returncode, 0, result.stderr)
        first = row("2025-02-02", 6600, 0, 0, 7200, partial=False)
        first["dev_tools_breakdown"] = [{"name": "GitHub", "seconds": 4200}, {"name": "Terminal", "seconds": 2400}]
        self.assertEqual(json.loads(self.output.read_text())["daily"], [
            first, row("2025-02-03", 600, 300, 300, 900, "GitHub"),
        ])

    def test_phone_events_use_utc_for_both_day_selection_and_order(self):
        with sqlite3.connect(self.root / "phone.db") as db:
            db.executemany("INSERT INTO life_events VALUES ('phone', ?, ?, ?)", [
                ("2025-03-24T07:50:00+08:00", "app_foreground", '{"app":"GitHub"}'),
                ("2025-03-23T23:55:00Z", "screen_off", "{}"),
            ])
        result = self.export({})
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(json.loads(self.output.read_text())["daily"],
                         [row("2025-03-23", 300, 0, 0, 300, "GitHub")])

    def test_unclassified_browser_on_another_awake_host_conflicts_with_dev(self):
        t = "2025-02-02T00:00:00Z"
        result = self.export({
            "aw-watcher-afk_a": [event(t, 30, status="not-afk")],
            "aw-watcher-window_a": [event(t, 30, app="Firefox")],
            "aw-watcher-afk_b": [event(t, 30, status="not-afk")],
            "aw-watcher-window_b": [event(t, 30, app="editor")],
        })
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(json.loads(self.output.read_text())["daily"],
                         [row("2025-02-02", 0, 0, 0, 30)])

    def test_simultaneous_tools_have_one_shared_duration(self):
        t = "2025-02-02T00:00:00Z"
        result = self.export({
            "aw-watcher-afk_a": [event(t, 30, status="not-afk")],
            "aw-watcher-window_a": [event(t, 30, app="shell")],
            "aw-watcher-afk_b": [event(t, 30, status="not-afk")],
            "aw-watcher-window_b": [event(t, 30, app="editor")],
        })
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(json.loads(self.output.read_text())["daily"],
                         [row("2025-02-02", 30, 0, 0, 30, "Multiple tools")])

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

    def test_classifier_failure_is_not_an_unrelated_tab(self):
        self.output.parent.mkdir()
        self.output.write_text("previous")
        (self.root / "aw_common.py").write_text(COMMON + """
def get_browser_dev_tool_name(url, title):
    raise ValueError("private classifier failure")
""")
        result = self.export({
            "aw-watcher-web-firefox_a": [
                event("2025-02-02T00:00:00Z", 10, url="https://code.invalid:9443/private"),
            ]
        })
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

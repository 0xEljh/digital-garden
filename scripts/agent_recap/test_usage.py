"""Exercise the public projection against synthetic T3 records."""

import json
import sqlite3
import unittest
from datetime import UTC, datetime, timedelta

if __package__:
    from .usage import usage
else:
    from usage import usage


MONDAY = "2025-01-06"
SOL = "gpt-6.1-sol"


def at(seconds):
    moment = datetime(2025, 1, 6, tzinfo=UTC) + timedelta(seconds=seconds)
    return moment.isoformat(timespec="milliseconds").replace("+00:00", "Z")


class Usage(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        self.addCleanup(self.db.close)
        self.db.executescript("""
            CREATE TABLE orchestration_v2_projection_runs
              (run_id, thread_id, provider_thread_id, provider, status, completed_at, payload_json);
            CREATE TABLE orchestration_v2_projection_turn_items
              (run_id, thread_id, provider_thread_id, type, status, payload_json, inline_work_output);
            CREATE INDEX orchestration_v2_projection_turn_items_fold_run_idx
              ON orchestration_v2_projection_turn_items(run_id) WHERE inline_work_output >= 0;
            CREATE TABLE orchestration_v2_projection_runtime_requests (thread_id, created_at, resolved_at);
            CREATE TABLE orchestration_v2_projection_run_attempts (attempt_id, run_id);
            CREATE TABLE orchestration_v2_projection_provider_turns
              (run_attempt_id, thread_id, provider_thread_id, status, payload_json);
            CREATE TABLE orchestration_v2_projection_subagents
              (run_id, thread_id, child_thread_id, provider_thread_id, origin, status,
               started_at, completed_at, payload_json);
        """)

    def insert(self, table, *values):
        self.db.execute(
            f"INSERT INTO orchestration_v2_projection_{table} VALUES ({','.join('?' * len(values))})",
            values,
        )

    def add_run(self, key, start=0, end=10, model=SOL, status="completed"):
        payload = json.dumps(
            {"startedAt": at(start), "modelSelection": {"model": model}}
        )
        self.insert("runs", key, key, "p", "codex", status, at(end), payload)
        self.insert("run_attempts", key, key)

    def item(
        self, key, start, end, tool=None, status="completed", provider="p", **data
    ):
        payload = json.dumps(
            dict(startedAt=at(start), completedAt=at(end), toolName=tool, **data)
        )
        self.insert(
            "turn_items",
            key,
            key or "native",
            provider,
            "dynamic_tool" if tool else "reasoning",
            status,
            payload,
            0,
        )

    def turn(self, key, **data):
        tokens = dict(
            usageScope="main_agent",
            usageStatus="complete",
            inputTokens=4,
            cachedInputTokens=4,
            cacheCreationTokens=0,
            outputTokens=0,
            reasoningTokens=0,
        )
        tokens.update(data)
        self.insert(
            "provider_turns",
            key,
            key,
            "p",
            "completed",
            json.dumps({"turnTokenUsage": tokens}),
        )

    def project(self, weeks=(MONDAY,)):
        self.db.execute("PRAGMA query_only=ON")
        return usage(self.db, list(weeks))

    def test_clip_merge_and_subtract_waits_before_including_calls(self):
        self.add_run("main", -5, 0)
        self.item("main", -6, -3)
        self.item("main", -4, 1, "Skill", "failed", input={"skill": "private-name"})
        self.insert("runtime_requests", "main", at(-4), at(-2))
        self.insert("runtime_requests", "main", at(-3), at(-1))
        self.add_run("idle")
        self.item("idle", 0, 10, "task")
        self.item("idle", 0, 10, provider="wrong")
        self.item("idle", 0, 0, "skill", input={"id": "idle"})
        self.add_run("unknown", model="unlisted")
        self.add_run("outside", end=604800)
        self.add_run("failed", status="failed")
        self.item(None, 0, 1, "skill", input={"name": "native-name"})
        self.item(None, 1, 604800, "skill", input={"name": "outside"})
        (row,), measured, calls = self.project()
        self.assertEqual(measured, {"main": MONDAY})
        self.assertCountEqual(
            calls, [("main", "private-name", MONDAY), ("native", "native-name", MONDAY)]
        )
        self.assertEqual(row["completedRuns"], 3)
        self.assertEqual(
            row["daily"][0],
            dict(completedRuns=3, runs=1, seconds=2, pricedRuns=0, apiMicros=None),
        )
        self.assertNotIn("private-name", json.dumps(row))

    def test_week_and_day_use_utc_for_offset_timestamps(self):
        self.add_run("offset", 604790, 604799)
        self.item("offset", 604790, 604799)
        self.db.execute(
            "UPDATE orchestration_v2_projection_runs SET completed_at = ?",
            ("2025-01-13T00:59:59+01:00",),
        )
        (row,), _, _ = self.project()
        self.assertEqual(row["daily"][-1]["seconds"], 9)

    def test_weekly_rounding_per_model_and_earliest_daily_remainder(self):
        for index, key in enumerate(("first", "second")):
            end = index * 86400
            self.add_run(key, end - 1, end, SOL + "-ultrafast")
            self.item(key, end - 0.4, end)
            self.turn(key, otherUsage={"outputTokens": 9999})
        self.add_run("other", model="gpt-6-luna")
        self.item("other", 0, 0.5)
        self.turn("other", inputTokens=4, cachedInputTokens=0)
        self.add_run("tiny", model="gpt-6-astra")
        self.item("tiny", 0, 0.4, "skill", input={"id": "research"})
        (row,), measured, calls = self.project()
        self.assertEqual(row["completedRuns"], 4)
        self.assertNotIn("GPT-6 Astra", row["models"])
        self.assertNotIn("tiny", measured)
        self.assertFalse(calls)
        self.assertEqual(
            row["models"]["GPT-6.1 Sol"],
            dict(runs=2, seconds=1, pricedRuns=2, apiMicros=1),
        )
        self.assertEqual(
            row["models"]["GPT-6 Luna"],
            dict(runs=1, seconds=1, pricedRuns=1, apiMicros=0),
        )
        self.assertEqual([d["seconds"] for d in row["daily"]], [2, 0, 0, 0, 0, 0, 0])
        self.assertEqual(
            [d["apiMicros"] for d in row["daily"]], [1, 0, None, None, None, None, None]
        )

    def test_only_complete_single_turn_usage_is_priced(self):
        for key in ("good", "multiple", "partial", "invalid"):
            self.add_run(key)
            self.item(key, 0, 1)
        self.turn(
            "good",
            inputTokens=15,
            cachedInputTokens=10,
            cacheCreationTokens=1,
            outputTokens=2,
            reasoningTokens=1,
        )
        self.turn("multiple")
        self.turn("multiple")
        self.turn("partial", usageStatus="partial")
        self.turn("invalid", inputTokens=2)
        (row,), _, _ = self.project()
        self.assertEqual(
            row["models"]["GPT-6.1 Sol"],
            dict(runs=4, seconds=4, pricedRuns=1, apiMicros=32),
        )

    def test_handoffs_require_unique_measured_child_in_same_week(self):
        self.add_run("sender")
        self.item("sender", 0, 1)
        for key in ("child", "duplicate", "same", "late"):
            model = SOL if key == "same" else "gpt-6-luna"
            self.add_run(key, end=604800 if key == "late" else 5, model=model)
            self.item(key, 1, 2)
            for _ in range(2 if key == "duplicate" else 1):
                self.insert(
                    "subagents",
                    "sender",
                    "sender",
                    key,
                    "p",
                    "app_owned",
                    "completed",
                    at(0),
                    at(604800),
                    json.dumps({"model": model}),
                )
        (row, later, idle), _, _ = self.project((MONDAY, "2025-01-13", "2025-01-20"))
        self.assertEqual(
            row["handoffs"], [{"from": "GPT-6.1 Sol", "to": "GPT-6 Luna", "count": 1}]
        )
        self.assertEqual(row["unresolved"], 3)
        self.assertEqual(later["daily"][0]["runs"], 1)
        self.assertEqual(idle["models"], {})
        self.assertEqual(
            idle["daily"],
            [dict(completedRuns=0, runs=0, seconds=0, pricedRuns=0, apiMicros=None)]
            * 7,
        )


if __name__ == "__main__":
    unittest.main()

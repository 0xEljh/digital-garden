"""Exercise helper usage against synthetic T3, OpenCode and Claude Code records."""

import json
import sqlite3
import tempfile
import unittest
from pathlib import Path

if __package__:
    from .helpers import helpers
    from .test_usage import MONDAY, SOL, at
    from .usage import _ms, usage
else:
    from helpers import helpers
    from test_usage import MONDAY, SOL, at
    from usage import _ms, usage

WEEK = 604800
OPUS = "claude-opus-5-6"


class Helpers(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        self.addCleanup(self.db.close)
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.projects = Path(folder.name)
        self.db.executescript("""
            ATTACH ':memory:' AS oc;
            CREATE TABLE oc.session_v2 (id, parent_id, fork_session_id);
            CREATE TABLE oc.session_message (session_id, type, seq, time_created, data);
            CREATE TABLE orchestration_v2_projection_runs
              (run_id, thread_id, provider_thread_id, provider, status, completed_at, payload_json);
            CREATE TABLE orchestration_v2_projection_provider_threads (thread_id, driver, payload_json);
            CREATE TABLE orchestration_v2_projection_runtime_requests (thread_id, created_at, resolved_at);
            CREATE TABLE orchestration_v2_projection_subagents
              (run_id, thread_id, child_thread_id, provider_thread_id, driver, origin, status,
               started_at, completed_at, payload_json);
            CREATE TABLE orchestration_v2_projection_turn_items
              (run_id, thread_id, provider_thread_id, type, status, payload_json, inline_work_output);
            CREATE INDEX orchestration_v2_projection_turn_items_fold_run_idx
              ON orchestration_v2_projection_turn_items(run_id) WHERE inline_work_output >= 0;
        """)

    def link(self, session, driver="opencode", run=False):
        ref = json.dumps({"nativeThreadRef": {"nativeId": session}})
        self.db.execute(
            "INSERT INTO orchestration_v2_projection_provider_threads VALUES (?,?,?)",
            (session, driver, ref),
        )
        if run:
            self.db.execute(
                "INSERT INTO orchestration_v2_projection_runs (thread_id) VALUES (?)",
                (session,),
            )

    def session(self, key, parent=None, fork=None):
        self.db.execute("INSERT INTO oc.session_v2 VALUES (?,?,?)", (key, parent, fork))

    def reply(self, session, end, output=1, model=SOL, **data):
        tokens = dict(input=0, output=output, reasoning=1, cache=dict(read=10, write=0))
        data = {
            "model": {"providerID": "openai", "id": model},
            "tokens": tokens,
            "time": {"completed": _ms(at(end))},
            **data,
        }
        self.db.execute(
            "INSERT INTO oc.session_message VALUES (?,'assistant',?,?,?)",
            (session, end, _ms(at(end)), json.dumps(data)),
        )

    def item(self, thread, start, end, kind="reasoning"):
        self.db.execute(
            """INSERT INTO orchestration_v2_projection_turn_items
               (thread_id, type, status, payload_json) VALUES (?,?,'completed',?)""",
            (
                thread,
                kind,
                json.dumps({"startedAt": at(start), "completedAt": at(end)}),
            ),
        )

    def transcript(self, path, *records):
        path = self.projects / "project" / path
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text("".join(json.dumps(r) + "\n" for r in records))

    def project(self, weeks=(MONDAY,)):
        found = helpers(self.db, self.projects, list(weeks))
        return sorted((h.day, h.raw, h.ms, h.nanos) for h in found)

    def test_nested_opencode_helpers_count_but_other_roots_do_not(self):
        self.link("root", run=True)
        self.session("root")
        self.link("delegated", run=True)
        self.session("delegated", "root")
        for key, parent in (("child", "root"), ("nested", "child")):
            self.link(key)
            self.session(key, parent)
        self.session("outside")
        self.session("unrelated", "outside")
        self.session("copy", "root", "root")
        for key in ("root", "delegated", "child", "nested", "unrelated", "copy"):
            self.reply(key, 5)
        self.item("child", 0, 2)
        self.item("child", 1, 3)
        self.item("child", 3, 9, "command_execution")
        self.item("nested", 0, 1)
        # Ten cache reads at $0.10/M and two output tokens at $10/M.
        price = 10 * 100 + 2 * 10000
        self.assertEqual(
            self.project(),
            [
                (MONDAY, "openai/" + SOL, 1000, price),
                (MONDAY, "openai/" + SOL, 3000, price),
            ],
        )

    def test_resumed_helper_counts_once_per_week_on_its_last_active_day(self):
        self.link("root", run=True)
        self.link("child")
        self.session("child", "root")
        for end in (5, 86400 * 2, WEEK + 5):
            self.reply("child", end)
            self.item("child", end - 1, end)
        self.reply("child", 7, tokens=None, error={"type": "limit"})
        found = self.project((MONDAY, "2025-01-13"))
        self.assertEqual(
            [(day, ms) for day, _, ms, _ in found],
            [("2025-01-08", 2000), ("2025-01-13", 1000)],
        )
        self.assertEqual(found[0][3], 2 * found[1][3])

    def test_missing_tokens_keep_the_helper_unpriced(self):
        self.link("root", run=True)
        self.link("child")
        self.session("child", "root")
        self.reply("child", 5)
        self.reply("child", 6, tokens=None)
        self.item("child", 0, 5)
        self.assertEqual(self.project(), [(MONDAY, "openai/" + SOL, 5000, None)])

    def test_claude_workflow_agents_use_transcripts_without_copied_replies(self):
        self.link("main", "claudeAgent", run=True)

        def user(second, *content):
            return dict(
                type="user", timestamp=at(second), message={"content": list(content)}
            )

        def reply(second, key, *content, model=OPUS):
            usage = dict(
                input_tokens=1,
                cache_read_input_tokens=10,
                cache_creation_input_tokens=2,
                output_tokens=3,
            )
            return dict(
                type="assistant",
                timestamp=at(second),
                message=dict(id=key, model=model, content=list(content), usage=usage),
            )

        def call(key, name):
            return dict(type="tool_use", id=key, name=name)

        def result(key):
            return dict(type="tool_result", tool_use_id=key)

        copied = reply(1, "parent")
        self.transcript("main.jsonl", copied)
        self.transcript(
            "main/subagents/workflows/wf/agent-one.jsonl",
            copied,
            user(10),
            reply(12, "a", call("read", "Read")),
            reply(13, "a", call("shell", "Bash")),
            user(14, result("read")),
            user(50, result("shell")),
            reply(51, "b"),
        )
        torn = self.projects / "project/main/subagents/workflows/wf/agent-one.jsonl"
        torn.write_text(torn.read_text() + '{"type":"assistant","mess{"type":"user"}\n')
        self.transcript(
            "main/subagents/agent-limited.jsonl",
            user(0),
            reply(9, "limit", model="<synthetic>"),
        )
        self.transcript("elsewhere/subagents/agent-two.jsonl", user(0), reply(9, "c"))
        # Generation 10-13 and 50-51, plus the read ending at 14. Shell time is excluded.
        price = 2 * (4000 + 10 * 200 + 2 * 5000 + 3 * 20000)
        self.assertEqual(self.project(), [(MONDAY, OPUS, 5000, price)])

    def test_other_native_helpers_are_timed_without_a_price(self):
        self.db.execute(
            """INSERT INTO orchestration_v2_projection_subagents
               (child_thread_id, driver, origin, payload_json)
               VALUES ('neon','antigravity','provider_native','{"model":"gemini-4-neon-high"}')"""
        )
        self.item("neon", 0, 4)
        self.assertEqual(self.project(), [(MONDAY, "gemini-4-neon-high", 4000, None)])
        found = helpers(self.db, self.projects, [MONDAY])
        (row,), measured, _ = usage(self.db, [MONDAY], found)
        self.assertEqual(row["models"]["Gemini 4 Neon"]["runs"], 1)
        self.assertEqual(row["completedRuns"], 1)
        # Skill rankings must still see only T3 runs.
        self.assertEqual(measured, {})


if __name__ == "__main__":
    unittest.main()

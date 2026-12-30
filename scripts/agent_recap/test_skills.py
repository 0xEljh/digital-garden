"""Exercise the weekly rankings against synthetic T3 and OpenCode records."""

import json
import sqlite3
import unittest
from datetime import datetime

if __package__:
    from .skills import rankings
else:
    from skills import rankings


WEEKS = ["2027-01-04", "2027-01-11", "2027-01-18", "2027-01-25"]


def stamp(second):
    return f"2027-01-03T23:59:{second:02}.000Z"


class SkillRankings(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        self.addCleanup(self.db.close)
        self.db.executescript("""
            ATTACH ':memory:' AS oc;
            CREATE TABLE oc.session_v2 (id, parent_id, fork_session_id, metadata, directory);
            CREATE TABLE oc.session_message (id, session_id, type, seq, time_created, data);
            CREATE TABLE orchestration_v2_projection_threads (thread_id, payload_json);
            CREATE TABLE orchestration_v2_projection_subagents (
                subagent_id INTEGER PRIMARY KEY, origin, thread_id, child_thread_id,
                provider_thread_id, started_at, payload_json);
            CREATE TABLE orchestration_v2_projection_provider_threads (
                provider_thread_id, thread_id, driver, payload_json);
            CREATE TABLE orchestration_v2_projection_runs (
                run_id, thread_id, provider_thread_id, ordinal, completed_at, payload_json);
            CREATE TABLE orchestration_v2_projection_messages (
                message_id INTEGER PRIMARY KEY, thread_id, run_id, role, created_at, payload_json);
            CREATE TABLE orchestration_v2_projection_turn_items (
                turn_item_id INTEGER PRIMARY KEY, thread_id, run_id, type, status, updated_at,
                inline_work_output, payload_json);
        """)
        self.thread("root")

    def thread(self, name, parent=None, native=False, tree=None, prompt=""):
        data = {"worktreePath": tree}
        if parent:
            data["lineage"] = {
                "relationshipToParent": "subagent",
                "parentThreadId": parent,
            }
            origin = "provider_native" if native else "app_owned"
            self.db.execute(
                "INSERT INTO orchestration_v2_projection_subagents VALUES(NULL,?,?,?,?,?,?)",
                (origin, parent, name, name, stamp(0), json.dumps({"prompt": prompt})),
            )
        self.db.execute(
            "INSERT INTO orchestration_v2_projection_threads VALUES(?,?)",
            (name, json.dumps(data)),
        )
        self.db.execute(
            "INSERT INTO orchestration_v2_projection_provider_threads VALUES(?,?,'opencode',?)",
            (name, name, json.dumps({"nativeThreadRef": {"nativeId": name}})),
        )
        if not native:
            run = {"startedAt": stamp(0), "userMessageId": 1}
            if tree:
                run["workspacePreparation"] = {"type": "worktree"}
            self.db.execute(
                "INSERT INTO orchestration_v2_projection_runs VALUES(?,?,?,1,?,?)",
                (name, name, name, "2027-01-04T00:01:00.000Z", json.dumps(run)),
            )

    def request(self, at, text, author="user", **extra):
        data = {
            "text": text,
            "createdBy": author,
            "creationSource": "mobile" if author == "user" else "mcp",
            **extra,
        }
        self.db.execute(
            """
            INSERT INTO orchestration_v2_projection_messages
            VALUES(NULL,'root','root','user',?,?)""",
            (stamp(at), json.dumps(data)),
        )

    def delivery(self, at, text, *names):
        data = {"text": text, "skills": [{"name": name} for name in names]}
        ms = round(datetime.fromisoformat(stamp(at)).timestamp() * 1000)
        self.db.execute(
            "INSERT INTO oc.session_message VALUES(?,'root','user',?,?,?)",
            (at, at, ms, json.dumps(data)),
        )

    def tool(self, at, tool, status="completed", **args):
        data = {"toolName": tool, "input": args, "completedAt": stamp(at)}
        self.db.execute(
            """
            INSERT INTO orchestration_v2_projection_turn_items
            VALUES(NULL,'root','root','dynamic_tool',?,?,0,?)""",
            (status, stamp(at), json.dumps(data)),
        )

    def snapshot(self, calls=(), weeks=WEEKS):
        self.db.execute("PRAGMA query_only=1")
        return rankings(self.db, weeks, {"root": weeks[0]}, calls)

    def test_primary_threads_and_most_recent_returns_within_snapshot(self):
        self.thread(
            "worker", "root", tree="separate", prompt="Implement a full workflow"
        )
        self.thread(
            "review", "worker", tree="other", prompt="Act as pr-creator yourself."
        )
        self.thread("helper", "review", native=True)
        self.thread("second", "root", tree="independent")
        self.thread("maintenance", "root", native=True)
        self.db.executescript("""
            INSERT INTO oc.session_v2 VALUES ('bot',NULL,NULL,'{"attempt_id":1}','');
            INSERT INTO oc.session_v2 VALUES ('fork',NULL,'bot',NULL,'');
            INSERT INTO oc.session_v2 VALUES ('maintenance','fork',NULL,NULL,'');
        """)
        a, b, c, d = WEEKS
        calls = [(t, "pr", a) for t in ("helper", "review", "worker", "second", "root")]
        calls += [
            ("worker", "pr", b),
            ("helper", "pr", d),
            ("root", "pr", d),
            ("root", "unknown", c),
            ("maintenance", "research", c),
        ]
        report = self.snapshot(calls)
        self.assertEqual(report[a]["agentSkills"], {"pr": 3})
        self.assertEqual(report[b]["returningAgents"], {a: {"pr": 1}})
        self.assertEqual(
            report[c], {"agentSkills": {}, "userSkills": {}, "returningAgents": {}}
        )
        self.assertEqual(report[d]["returningAgents"], {a: {"pr": 1}, b: {"pr": 1}})
        self.assertEqual(
            self.snapshot(calls, WEEKS[1:])[d]["returningAgents"], {b: {"pr": 1}}
        )

    def test_messages_need_unambiguous_evidence_after_request(self):
        self.tool(1, "skill", id="wizard")
        self.request(2, "$splice $splice $wizard $retro $research $pr $unknown")
        self.delivery(3, "expanded", "splice", "retro", "unknown")
        self.delivery(4, "second attachment", "retro")
        self.tool(5, "skill", "failed", id="pr")
        self.tool(6, "read", filePath="/skills/research/SKILL.md")
        self.request(7, "$delicate")
        self.tool(8, "skill", name="delicate")
        self.request(9, "$delicate")
        self.request(10, "$statechart", scheduledTaskId="scheduled")
        self.tool(11, "skill", id="statechart")
        self.request(12, "$tinycharts", author="agent")
        self.delivery(13, "$tinycharts", "tinycharts")
        report = self.snapshot()[WEEKS[0]]
        self.assertEqual(
            report["userSkills"], {"splice": 1, "research": 1, "delicate": 1}
        )
        self.assertEqual(report["agentSkills"], {"tinycharts": 1})

    def test_command_requires_expansion_with_matching_arguments(self):
        expanded = "Read and follow `~/.config/opencode/skills/high-standards/SKILL.md`.\n\nTask:\n"
        for delivery, count in [
            (expanded + "polish", 1),
            (expanded + "other", 0),
            ("/high-standards polish", 0),
        ]:
            with self.subTest(delivery=delivery):
                self.db.execute("PRAGMA query_only=0")
                self.db.execute("DELETE FROM oc.session_message")
                self.db.execute("DELETE FROM orchestration_v2_projection_messages")
                self.request(1, "/high-standards polish")
                self.delivery(2, delivery)
                actual = self.snapshot()[WEEKS[0]]["userSkills"]
                self.assertEqual(actual, {"high-standards": 1} if count else {})

    def test_separate_requests_can_repeat_but_cannot_share_evidence(self):
        self.request(1, "$splice $research")
        self.delivery(2, "$splice", "splice")
        self.request(3, "$splice $research")
        self.delivery(4, "$splice $research", "splice", "research")
        self.assertEqual(self.snapshot()[WEEKS[0]]["userSkills"], {"splice": 2})

    def test_delegated_command_credits_primary_thread(self):
        self.request(1, "/high-standards polish", author="agent")
        self.delivery(
            2,
            "Read and follow `~/.config/opencode/skills/high-standards/SKILL.md`."
            "\n\nTask:\npolish",
        )
        report = self.snapshot()[WEEKS[0]]
        self.assertEqual(report["agentSkills"], {"high-standards": 1})
        self.assertEqual(report["userSkills"], {})


if __name__ == "__main__":
    unittest.main()

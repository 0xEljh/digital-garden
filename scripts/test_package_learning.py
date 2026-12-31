"""Run with python3 scripts/test_package_learning.py after a frozen Bun install."""

import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest


ROOT = Path(__file__).resolve().parents[1]


class LearningPackageTest(unittest.TestCase):
    def test_publish_from_standalone_renderer(self):
        with tempfile.TemporaryDirectory() as tmp:
            directory = Path(tmp)
            bundle = directory / "renderer"
            subprocess.run(
                [sys.executable, "scripts/package-learning.py", bundle], cwd=ROOT, check=True
            )
            self.assertFalse(any(path.is_symlink() for path in bundle.rglob("*")))
            state = directory / "state"
            state.mkdir()

            def writer(*args, request=None):
                result = subprocess.run(
                    ["bun", "--no-install", "scripts/garden-publish.ts", *args],
                    cwd=bundle,
                    env={
                        "PATH": os.environ["PATH"],
                        "HOME": tmp,
                        "GARDEN_LEARNING_ROOT": str(state),
                        "GARDEN_LEARNING_TARGET": "staging",
                    },
                    input=json.dumps(request),
                    text=True,
                    capture_output=True,
                )
                self.assertEqual(result.returncode, 0, result.stderr + result.stdout)
                return json.loads(result.stdout)

            self.assertEqual(writer("init")["result"], "initialized")
            receipt = writer(request={
                "format": 1, "operation": "publish", "target": "staging",
                "markdown": (ROOT / "examples/learning/aliasing.md").read_text(),
            })
            self.assertEqual(receipt["result"], "created")
            pages = state / "current/public"
            for page in [pages / "index.html", pages / "entry/aliasing.html"]:
                self.assertIn(f'data-revision="{receipt["revision"]}"', page.read_text())


if __name__ == "__main__":
    unittest.main()

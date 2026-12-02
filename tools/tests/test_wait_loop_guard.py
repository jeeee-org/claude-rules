"""hooks/test_wait-loop-guard.sh を unittest の一括実行に載せる。"""
import subprocess
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


class WaitLoopGuardTest(unittest.TestCase):
    def test_shell_cases(self):
        r = subprocess.run(["bash", str(ROOT / "hooks" / "test_wait-loop-guard.sh")],
                           capture_output=True, text=True)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertIn("fail=0", r.stdout)


if __name__ == "__main__":
    unittest.main()

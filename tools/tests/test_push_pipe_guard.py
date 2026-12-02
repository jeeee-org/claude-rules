"""hooks/test_push-pipe-guard.sh を unittest の一括実行に載せ、
引用符・ヒアドキュメントを空にする前処理が wait-loop-guard と食い違っていないかを見る。

前処理は共通の部品にまとめず、各フックに同じものを持たせている（1ファイルで完結させ、
部品の置き忘れでフックが黙って効かなくなるのを避けるため。NOTES.md）。代わりにここで揃える。
"""
import ast
import subprocess
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
HOOKS = ROOT / "hooks"
SHARED = ("strip_noise", "HEREDOC_RE")


def shared_parts(path: Path) -> dict:
    text = path.read_text(encoding="utf-8")
    parts = {}
    for node in ast.parse(text).body:
        if isinstance(node, ast.FunctionDef) and node.name in SHARED:
            parts[node.name] = ast.get_source_segment(text, node)
        elif isinstance(node, ast.Assign):
            for t in node.targets:
                if isinstance(t, ast.Name) and t.id in SHARED:
                    parts[t.id] = ast.get_source_segment(text, node)
    return parts


class PushPipeGuardTest(unittest.TestCase):
    def test_shell_cases(self):
        r = subprocess.run(["bash", str(HOOKS / "test_push-pipe-guard.sh")],
                           capture_output=True, text=True)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertIn("fail=0", r.stdout)

    def test_strip_noise_matches_wait_loop_guard(self):
        a = shared_parts(HOOKS / "push-pipe-guard.py")
        b = shared_parts(HOOKS / "wait-loop-guard.py")
        for name in SHARED:
            self.assertIn(name, a)
            self.assertEqual(a[name], b.get(name),
                             f"{name} が2つのフックで食い違っています。両方を同じに直してください")


if __name__ == "__main__":
    unittest.main()

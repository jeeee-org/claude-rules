#!/usr/bin/env python3
"""slop_lint.py のテスト：python3 tools/test_slop_lint.py"""
from __future__ import annotations
import subprocess, sys, tempfile, unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import slop_lint as L  # noqa: E402

ROWS = L.load_table(L.TABLE)


def hits(text, plain=False):
    return L.lint(text, ROWS, plain)


def words(text, plain=False):
    return [h["text"] for h in hits(text, plain) if h["kind"] == "語"]


class Table(unittest.TestCase):
    def test_table_loads(self):
        self.assertGreater(len(ROWS), 20)

    def test_bad_table_is_error(self):
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "t.tsv"
            p.write_text("版\tバージョン\n", encoding="utf-8")
            with self.assertRaises(ValueError):
                L.load_table(p)
            p.write_text("単:版画\tx\t\t\n", encoding="utf-8")
            with self.assertRaises(ValueError):
                L.load_table(p)
            p.write_text("(\tx\t\t\n", encoding="utf-8")
            with self.assertRaises(ValueError):
                L.load_table(p)


class Words(unittest.TestCase):
    def test_single_kanji_standalone_hits(self):
        self.assertIn("版", words("直した版を公開する。"))
        self.assertIn("箱", words("tmuxの箱で動かす。"))
        self.assertIn("型", words("報告の型に沿って書く。"))

    def test_single_kanji_in_compound_is_skipped(self):
        self.assertEqual(words("出版の予定と型番、大型の箱根の旅、データ型。"), [])

    def test_single_kanji_after_ascii_is_skipped(self):
        self.assertEqual(words("AI版のテスト、Web版、A型、第2版、3段。"), [])

    def test_phrases(self):
        self.assertIn("することができ", words("設定することができます。"))
        self.assertIn("いかがでしたか", words("いかがでしたか。"))

    def test_exclusion(self):
        self.assertEqual(words("お知らせの欄を見る。"), [])
        self.assertIn("知らせ", words("完了の知らせを送る。"))
        self.assertEqual(words("お試しください。"), [])
        self.assertEqual(words("一通り試しました。"), [])
        self.assertIn("試し", words("試しの台本を作る。"))

    def test_inline_code_and_code_block_skipped(self):
        self.assertEqual(words("`版`を見る\n```\n型 の 箱\n```\n"), [])


class Marks(unittest.TestCase):
    def test_space_between_ascii_and_japanese(self):
        self.assertTrue(any(h["kind"] == "記号" for h in hits("install.sh を実行する")))
        self.assertFalse(any(h["kind"] == "記号" for h in hits("`install.sh`を実行する")))

    def test_markdown_only_in_plain(self):
        self.assertFalse(any("太字" in h["text"] for h in hits("**大事**です")))
        self.assertTrue(any("太字" in h["text"] for h in hits("**大事**です", plain=True)))
        self.assertTrue(any("見出し" in h["text"] for h in hits("## 題", plain=True)))

    def test_same_ending_three_times(self):
        t = "動きます。止まります。戻ります。"
        self.assertTrue(any(h["memo"] == "同じ文末が3つ続く" for h in hits(t)))
        self.assertFalse(any(h["memo"] == "同じ文末が3つ続く" for h in hits("動きます。止まりました。戻ります。")))

    def test_crowded_bullet(self):
        self.assertTrue(any(h["memo"] == "1項目に句点が多い" for h in hits("・一。二。三。")))
        self.assertFalse(any(h["memo"] == "1項目に句点が多い" for h in hits("・一つだけです。")))


class Cli(unittest.TestCase):
    def run_cli(self, text, *args):
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "a.txt"
            p.write_text(text, encoding="utf-8")
            return subprocess.run([sys.executable, str(HERE / "slop_lint.py"), str(p), *args], capture_output=True, text=True)

    def test_exit_codes(self):
        self.assertEqual(self.run_cli("普通の文です。").returncode, 0)
        r = self.run_cli("直した版です。")
        self.assertEqual(r.returncode, 1)
        self.assertIn("バージョン", r.stdout)
        r = subprocess.run([sys.executable, str(HERE / "slop_lint.py"), "/nonexistent"], capture_output=True, text=True)
        self.assertEqual(r.returncode, 2)

    def test_json(self):
        r = self.run_cli("直した版です。", "--json")
        self.assertIn('"suggest"', r.stdout)


if __name__ == "__main__":
    unittest.main(verbosity=1)

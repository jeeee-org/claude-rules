#!/usr/bin/env python3
"""AIスロップの機械の検査。語の表と記号の決まりで当たる所を出す（候補であり、全部が誤りではない）。

  python3 tools/slop_lint.py <ファイル> [--plain] [--json] [--table 語の表.tsv]

--plain : 素の文字で届く文（チャット・メール）。Markdownの記号も拾う。
終わりの番号：0＝当たり無し、1＝当たりあり、2＝使い方の誤り・表の誤り。
"""
from __future__ import annotations
import argparse, json, re, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
TABLE = HERE.parent / "語の表.tsv"
KANJI_KANA = r"[一-鿿々゠-ヿ]"


def load_table(path: Path) -> list[dict]:
    rows = []
    for n, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        if not line.strip() or line.startswith("#"):
            continue
        cols = line.split("\t")
        if len(cols) != 4:
            raise ValueError(f"{path.name}:{n}: 列は4つ（パターン・候補・除外・メモ）。いまは{len(cols)}")
        pat, sug, excl, memo = cols
        if not pat or not sug:
            raise ValueError(f"{path.name}:{n}: パターンと候補は空にできない")
        if pat.startswith("単:"):
            ch = pat[2:]
            if len(ch) != 1:
                raise ValueError(f"{path.name}:{n}: 「単:」の後は1字")
            # 前に英数字が付く物（AI版・Web版・A型・第2版・3段）は普通の言い方なので当てない
            pat = rf"(?<!{KANJI_KANA})(?<![A-Za-z0-9]){re.escape(ch)}(?!{KANJI_KANA})"
        try:
            rx = re.compile(pat)
            ex = re.compile(excl) if excl else None
        except re.error as e:
            raise ValueError(f"{path.name}:{n}: 正規表現の誤り：{e}") from e
        rows.append({"rx": rx, "ex": ex, "sug": sug, "memo": memo, "src": cols[0]})
    return rows


INLINE_CODE = re.compile(r"`[^`]*`")
SPACE_AJ = re.compile(r"[A-Za-z0-9][  ][぀-ヿ一-鿿]|[぀-ヿ一-鿿][  ][A-Za-z0-9]")
EMOJI = re.compile("[\U0001F300-\U0001FAFF☀-➿]")
MD = [(re.compile(r"\*\*[^*]+\*\*"), "太字の**"), (re.compile(r"^\s{0,3}#{1,6}\s"), "見出しの#"),
      (re.compile(r"^\s*[-*]\s"), "箇条書きの- "), (re.compile(r"^\s*\|.*\|\s*$"), "表の|"),
      (re.compile(r"\[[^\]]+\]\([^)]+\)"), "リンクの[文字](URL)")]
ENDING = re.compile(r"(です|ます|でした|ました|ません|ください)。")


def lint(text: str, rows: list[dict], plain: bool = False) -> list[dict]:
    hits = []
    in_code = False
    endings: list[tuple[int, str]] = []
    for n, raw in enumerate(text.splitlines(), 1):
        if raw.strip().startswith("```"):
            in_code = not in_code
            continue
        if in_code:
            continue
        line = INLINE_CODE.sub(lambda m: " " * len(m.group(0)), raw)
        for r in rows:
            for m in r["rx"].finditer(line):
                if r["ex"]:
                    a, b = max(0, m.start() - 6), m.end() + 6
                    if any(e.start() <= m.start() and m.end() <= e.end() for e in r["ex"].finditer(line, a, b)):
                        continue
                hits.append({"line": n, "kind": "語", "text": m.group(0), "suggest": r["sug"], "memo": r["memo"],
                             "context": raw.strip()[:80]})
        for m in SPACE_AJ.finditer(line):
            hits.append({"line": n, "kind": "記号", "text": m.group(0), "suggest": "英数字と日本語の間の空白を消す", "memo": "", "context": raw.strip()[:80]})
        for m in EMOJI.finditer(line):
            hits.append({"line": n, "kind": "記号", "text": m.group(0), "suggest": "絵文字を消す", "memo": "", "context": raw.strip()[:80]})
        stripped = line.strip()
        if stripped.startswith(("・", "- ", "* ")) and (stripped.count("。") >= 3 or (stripped.count("。") >= 2 and len(stripped) > 80)):
            hits.append({"line": n, "kind": "文", "text": stripped[:20] + "…", "suggest": "1文ごとに改行し、続きは字下げ", "memo": "1項目に句点が多い", "context": raw.strip()[:80]})
        if plain:
            for rx, name in MD:
                if rx.search(raw):
                    hits.append({"line": n, "kind": "記号", "text": name, "suggest": "素の文字で届く所ではMarkdownを使わない", "memo": "", "context": raw.strip()[:80]})
        for m in ENDING.finditer(line):
            endings.append((n, m.group(1)))
    for i in range(len(endings) - 2):
        a, b, c = endings[i:i + 3]
        if a[1] == b[1] == c[1] and (i == 0 or endings[i - 1][1] != a[1]):
            hits.append({"line": a[0], "kind": "文", "text": f"〜{a[1]}。×3", "suggest": "文末を変えるか、文をまとめる", "memo": "同じ文末が3つ続く", "context": ""})
    hits.sort(key=lambda h: h["line"])
    return hits


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("file")
    ap.add_argument("--plain", action="store_true")
    ap.add_argument("--json", action="store_true")
    ap.add_argument("--table", default=str(TABLE))
    a = ap.parse_args(argv)
    try:
        rows = load_table(Path(a.table))
    except (OSError, ValueError) as e:
        print(f"語の表を読めない：{e}", file=sys.stderr)
        return 2
    p = Path(a.file)
    if not p.is_file():
        print(f"ファイルが無い：{p}", file=sys.stderr)
        return 2
    hits = lint(p.read_text(encoding="utf-8"), rows, a.plain)
    if a.json:
        print(json.dumps(hits, ensure_ascii=False, indent=1))
    else:
        for h in hits:
            memo = f"（{h['memo']}）" if h["memo"] else ""
            print(f"{h['line']}行 [{h['kind']}] 「{h['text']}」→ {h['suggest']}{memo}")
            if h["context"]:
                print(f"    {h['context']}")
        print(f"当たり {len(hits)} 件（候補。文脈で決める）")
    return 1 if hits else 0


if __name__ == "__main__":
    sys.exit(main())

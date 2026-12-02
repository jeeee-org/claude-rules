#!/usr/bin/env python3
"""push-pipe-guard (PreToolUse hook for Bash)

目的:
  `git push ... | grep ...` のように push の出力を管 (`|`) へ通すと、管の終了コードは
  最後のコマンド (grep 等) のものになり、push が弾かれても `&&` で後ろが止まらない。
  実際に 2 回、弾かれた push の後ろで `git worktree remove` と `git branch -D` まで走り、
  未 push の commit がどのブランチからも消えた。この形を実行前に止める。

止めるもの:
  - `git [-C <path>] [-c k=v] push ...` の直後の区切りが単独の `|` (`|&` を含む)
止めないもの:
  - `||` (push が失敗したときの分岐)、`;` `&&` 改行での連結
  - 同じコマンドに `set -o pipefail` (または `set -euo pipefail` 等) がある場合
  - 引用符の中・ヒアドキュメントの本文 (commit メッセージに書いた文字列など)

脱出弁: PUSH_PIPE_GUARD_OFF=1 をコマンドの先頭に付ける (理由を 1 行添えること)
終了コード: 0 = 通す / 2 = 止める (stderr の文面が Claude に返る)
"""
import json
import re
import sys

PUSH_RE = re.compile(
    r"(?<![\w-])git(?:\s+(?:-C|-c)\s+\S+|\s+--\S+)*\s+push(?![\w-])"
)
PIPEFAIL_RE = re.compile(r"\bset\s+(?:-[a-zA-Z]*o\s+pipefail|-o\s+pipefail|.*-o\s+pipefail)")
HEREDOC_RE = re.compile(r"<<-?\s*(['\"]?)(\w+)\1[^\n]*\n.*?\n\s*\2\s*(?=\n|$)", re.S)


def strip_noise(cmd: str) -> str:
    """ヒアドキュメントの本文と引用符の中身を空にする (誤検知を減らすため)。"""
    cmd = HEREDOC_RE.sub(" ", cmd)
    out = []
    i, n = 0, len(cmd)
    while i < n:
        c = cmd[i]
        if c == "\\" and i + 1 < n:
            out.append("  ")
            i += 2
            continue
        if c in ("'", '"'):
            j = i + 1
            while j < n and cmd[j] != c:
                if c == '"' and cmd[j] == "\\":
                    j += 1
                j += 1
            out.append(c + c)
            i = j + 1
            continue
        out.append(c)
        i += 1
    return "".join(out)


def next_operator(text: str, start: int) -> str:
    """start 以降で最初に現れる区切り (`|`, `||`, `|&`, `&&`, `;`, 改行) を返す。"""
    i, n = start, len(text)
    while i < n:
        c = text[i]
        if c == "\n" or c == ";":
            return c
        if c == "&":
            if i + 1 < n and text[i + 1] == "&":
                return "&&"
            # `2>&1` のような & はリダイレクトの一部なので読み飛ばす
            i += 1
            continue
        if c == "|":
            if i + 1 < n and text[i + 1] == "|":
                return "||"
            if i + 1 < n and text[i + 1] == "&":
                return "|&"
            return "|"
        if c == ")":
            return ")"
        i += 1
    return ""


def find_violation(cmd: str):
    text = strip_noise(cmd)
    if PIPEFAIL_RE.search(text):
        return None
    for m in PUSH_RE.finditer(text):
        op = next_operator(text, m.end())
        if op in ("|", "|&"):
            line_start = text.rfind("\n", 0, m.start()) + 1
            line_end = text.find("\n", m.end())
            return text[line_start: line_end if line_end != -1 else len(text)].strip()
    return None


MESSAGE = """push-pipe-guard: git push の出力を管 (|) へ通しています。

管の終了コードは最後のコマンドのものなので、push が弾かれても `&&` の後ろが走ります。
実際に 2 回、弾かれた push の後ろで worktree とブランチを消し、
未 push の commit を見失いました。

該当: {line}

直し方 (どれか 1 つ):
  - 管を外す: `git push origin HEAD` をそのまま実行する (remote: の行は気にしない)
  - 終了コードを残す: `git push ...; echo "push_exit=$?"` として、0 を見てから次へ進む
  - 先頭に `set -o pipefail;` を付ける
後片付け (worktree remove / branch -D) は、push の成功を確かめた別の呼び出しで行ってください。

このコマンドは実行されていません。判定が要らないと分かっている場合だけ、理由を 1 行述べて
先頭に PUSH_PIPE_GUARD_OFF=1 を付けて通してください。"""


def main() -> int:
    try:
        data = json.load(sys.stdin)
    except Exception:
        return 0
    if data.get("tool_name") not in (None, "Bash"):
        return 0
    cmd = (data.get("tool_input") or {}).get("command") or ""
    if not cmd or re.match(r"\s*PUSH_PIPE_GUARD_OFF=1\b", cmd):
        return 0
    line = find_violation(cmd)
    if line is None:
        return 0
    print(MESSAGE.format(line=line), file=sys.stderr)
    return 2


if __name__ == "__main__":
    sys.exit(main())

#!/usr/bin/env python3
"""wait-loop-guard (PreToolUse hook for Bash)

目的:
  `until <条件>; do sleep N; done` のような待ちのループは、条件が真になりえない形で
  書いても何も言わずに時間切れまで回る。気づくのは最後になる。実際に起きた形:
    - ログの置き場（ロググループ）を見違え、来ない行を待った
    - リモートで流したコマンドの中身が空のまま「成功」で返り、来ない結果を待った
    - `pgrep -f` が待つコマンド自身の引数に当たり、相手が終わっても抜けなかった
    - CI が書くコミットの件名に、待っているハッシュが入らなかった
  どれも 10〜25 分空振りした。ループに入る前に、条件を「いま真になるはずの既知の値」で
  1 回試させる。

止めるもの:
  - `until` / `while` / `for` のループの中に `sleep` があるコマンド
    (先頭に `WAIT_PRECHECKED="<何で試したか>";` があれば通す)
  - 上のループの中の `pgrep -f` (待つコマンド自身の引数に当たるので、印があっても止める)
止めないもの:
  - 引用符の中・ヒアドキュメントの本文の文字列
  - ループの無い単発の sleep (ハーネス側で止まる)

脱出弁: `WAIT_LOOP_GUARD_OFF=1;` をコマンドの先頭に置く (理由を 1 行添えること)
終了コード: 0 = 通す / 2 = 止める (stderr の文面が Claude に返る)
"""
import json
import re
import sys

HEREDOC_RE = re.compile(r"<<-?\s*(['\"]?)(\w+)\1[^\n]*\n.*?\n\s*\2\s*(?=\n|$)", re.S)
LOOP_RE = re.compile(r"(?<![\w-])(?:until|while|for)(?![\w-])")
DO_RE = re.compile(r"(?<![\w-])do(?![\w-])")
SLEEP_RE = re.compile(r"(?<![\w-])sleep(?![\w-])")
PGREP_F_RE = re.compile(r"(?<![\w-])pgrep\s+(?:-\w*\s+)*-\w*f")
MARK_RE = re.compile(r"""\s*WAIT_PRECHECKED=(?:"[^"]+"|'[^']+'|[^\s"';&|]+)""")
OFF_RE = re.compile(r"\s*WAIT_LOOP_GUARD_OFF=1\b")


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


def judge(cmd: str) -> "str | None":
    """止めるときは理由の種類 ("pgrep" / "loop") を、通すときは None を返す。"""
    if OFF_RE.match(cmd):
        return None
    text = strip_noise(cmd)
    if not (LOOP_RE.search(text) and DO_RE.search(text) and SLEEP_RE.search(text)):
        return None
    if PGREP_F_RE.search(text):
        return "pgrep"
    if MARK_RE.match(cmd):
        return None
    return "loop"


LOOP_MESSAGE = """wait-loop-guard: sleep を含む待ちのループです。

待ちのループは、条件が真になりえない形でも時間切れまで黙って回ります。
（実例: ログの置き場の見違い・中身が空のまま「成功」で返るコマンド・pgrep -f の自己一致・
待っている文字列が入らない出力を grep）

ループに入る前に、別の呼び出しで次の 2 点を済ませてください。
  1. 条件のコマンドを 1 回だけ流し、いま真になるはずの既知の値で当たることを見る
     （例: 1 つ前のマージのハッシュで同じ grep をして当たる / いまの値を表示して形を見る）
  2. 偽のあいだも途中の値を出す形にする（何も出さないループは、空振りと区別できない）

終わりを待つだけなら、Bash の run_in_background で流せば終わったときに知らせが来ます。

済ませたら、何で試したかを 1 行で書き、セミコロンで区切って先頭に置いてください。
  WAIT_PRECHECKED="1つ前のタグで同じgrepが当たった"; until ...; do ...; done
（`; ` が要ります。`VAR=値 until` は until が予約語として読まれず、構文エラーになります）

このコマンドは実行されていません。"""

PGREP_MESSAGE = """wait-loop-guard: 待ちのループの中で pgrep -f を使っています。

pgrep -f はコマンドライン全体を見るので、この待つコマンド自身（bash -c "... pgrep -f <パターン> ..."）
に当たり、相手が終わってもループが抜けません。

代わりに:
  - 相手を Bash の run_in_background で流し、終わりの知らせを待つ
  - 相手の PID を控えて `while kill -0 <PID> 2>/dev/null; do sleep 2; done`
  - 相手が書く出力ファイルの完了の行を grep する

このコマンドは実行されていません（WAIT_PRECHECKED があっても止めます）。"""


def main() -> int:
    try:
        data = json.load(sys.stdin)
    except Exception:
        return 0
    if data.get("tool_name") not in (None, "Bash"):
        return 0
    cmd = (data.get("tool_input") or {}).get("command") or ""
    verdict = judge(cmd) if cmd else None
    if verdict is None:
        return 0
    print(PGREP_MESSAGE if verdict == "pgrep" else LOOP_MESSAGE, file=sys.stderr)
    return 2


if __name__ == "__main__":
    sys.exit(main())

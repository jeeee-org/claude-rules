#!/usr/bin/env bash
# wait-loop-guard.py のテスト。実行: bash hooks/test_wait-loop-guard.sh
set -u
HOOK="$(cd "$(dirname "$0")" && pwd)/wait-loop-guard.py"
pass=0; fail=0

check() {  # check <期待する終了コード> <説明> <コマンド>
  local want=$1 name=$2 cmd=$3
  local got
  python3 -c 'import json,sys; print(json.dumps({"tool_name":"Bash","tool_input":{"command":sys.argv[1]}}))' "$cmd" \
    | python3 "$HOOK" 2>/dev/null
  got=$?
  if [ "$got" = "$want" ]; then pass=$((pass+1)); else fail=$((fail+1)); echo "NG: $name (want=$want got=$got)"; fi
}

# 止めるもの（実際に空振りした形を含む）
check 2 "件名をgrepして待つ" 'cd /x && for i in $(seq 1 30); do git fetch -q origin main; c=$(git log origin/main --oneline | grep abc1234); if [ -n "$c" ]; then break; fi; sleep 20; done'
check 2 "pgrep -f の自己一致" 'until ! pgrep -f "build.sh --all" >/dev/null; do sleep 2; done; cat out.txt'
check 2 "while の待ち"                 'while ! grep -q Ready log.txt; do sleep 1; done'
check 2 "複数行の until"               $'until aws logs filter-log-events --log-group-name g | grep -q x\ndo\n  sleep 30\ndone'
check 2 "印があっても pgrep -f は止める" 'WAIT_PRECHECKED="試した"; until ! pgrep -f foo; do sleep 2; done'
check 2 "pgrep -af も止める"           'while pgrep -af foo >/dev/null; do sleep 2; done'

# 止めないもの
check 0 "印あり"                       'WAIT_PRECHECKED="1つ前のタグで当たった"; until grep -q 1.0.181 v.yaml; do sleep 20; done'
check 0 "印あり（引用符なし）"         'WAIT_PRECHECKED=tag-1.0.180-hit; until grep -q x f; do sleep 5; done'
check 0 "ループの無い sleep"           'sleep 40'
check 0 "sleep の無いループ"           'for f in a b c; do echo $f; done'
check 0 "while read のループ"          'git log --oneline | while read l; do echo "$l"; done'
check 0 "引用符の中の文字列"           'git commit -m "until x; do sleep 1; done を直す"'
check 0 "ヒアドキュメントの本文"       $'cat > a.md <<\'EOF\'\nuntil x; do sleep 1; done\nEOF\necho ok'
check 0 "脱出弁"                       'WAIT_LOOP_GUARD_OFF=1; until x; do sleep 1; done'
check 0 "pgrep -f 単発（ループなし）"  'pgrep -f foo || echo none'
check 0 "sleep を含む別の単語"         'for f in a b; do echo sleepy-$f; done'
check 0 "Bash 以外のツール"            ''

echo "pass=$pass fail=$fail"
[ "$fail" = 0 ]

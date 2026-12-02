#!/usr/bin/env bash
# push-pipe-guard.py のテスト。実行: bash hooks/test_push-pipe-guard.sh
set -u
HOOK="$(cd "$(dirname "$0")" && pwd)/push-pipe-guard.py"
pass=0; fail=0

check() {  # check <期待する終了コード> <説明> <コマンド>
  local want=$1 name=$2 cmd=$3
  local got
  python3 -c 'import json,sys; print(json.dumps({"tool_name":"Bash","tool_input":{"command":sys.argv[1]}}))' "$cmd" \
    | python3 "$HOOK" 2>/dev/null
  got=$?
  if [ "$got" = "$want" ]; then pass=$((pass+1)); else fail=$((fail+1)); echo "NG: $name (want=$want got=$got)"; fi
}

# 止めるもの
check 2 "grep -v へ通す"            'git -C /x push -q origin HEAD:main 2>&1 | grep -v remote; git -C /x worktree remove /y'
check 2 "-C 無し・tail へ通す"       'git push origin HEAD | tail -3 && git branch -D foo'
check 2 "|& へ通す"                  'git push origin main |& tee out.txt'
check 2 "-c オプション付き"          'git -c core.sshCommand=ssh push origin x | cat'
check 2 "複数行の2行目"              $'cd /x\ngit -C /x push origin HEAD:main | grep -v remote\necho done'

# 止めないもの
check 0 "管なし"                     'git -C /x push -q origin HEAD:main && git -C /x worktree remove /y'
check 0 "終了コードを残す"           'git push origin HEAD:main; echo "push_exit=$?"'
check 0 "|| で分岐"                  'git push origin HEAD || echo failed'
check 0 "pipefail あり"              'set -o pipefail; git push origin HEAD | grep -v remote && echo ok'
check 0 "set -euo pipefail あり"     'set -euo pipefail; git push origin HEAD | tail -1'
check 0 "前段のコマンドの管"         'git log --oneline | head -3 && git push origin HEAD'
check 0 "commit メッセージ内の文字列" 'git commit -m "git push origin x | grep を直す" && git push origin x'
check 0 "ヒアドキュメント本文"       $'git commit -q -F - <<\'EOF\'\ngit push | grep の罠を書く\nEOF\ngit push origin HEAD'
check 0 "push を含む別の単語"        'git stash push -m tag | cat'
check 0 "脱出弁"                     'PUSH_PIPE_GUARD_OFF=1 git push origin HEAD | tail -1'
check 0 "git push --dry-run を管なし" 'git push --dry-run origin HEAD'
check 0 "2>&1 だけ"                  'git push origin HEAD 2>&1; echo "push_exit=$?"'

echo "pass=$pass fail=$fail"
[ "$fail" = 0 ]

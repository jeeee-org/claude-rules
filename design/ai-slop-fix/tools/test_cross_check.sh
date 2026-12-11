#!/usr/bin/env bash
# cross_check.sh のテスト（本物の agy は呼ばない）：bash tools/test_cross_check.sh
set -uo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
t="$(mktemp -d)"; trap 'rm -rf "$t"' EXIT
fail=0
ok() { echo "ok  $1"; }
ng() { echo "NG  $1"; fail=1; }

printf '直した版を公開します。\n二行目です。\n' > "$t/a.txt"

# 偽の agy：受けたプロンプトと、動いた場所を残す
cat > "$t/fake-agy" <<EOF
#!/usr/bin/env bash
pwd > "$t/pwd"
for a in "\$@"; do [[ "\$prev" == "-p" ]] && printf '%s' "\$a" > "$t/prompt"; prev="\$a"; done
printf '1\t語\t版\tバージョン\t普段使わない\n'
EOF
chmod +x "$t/fake-agy"

out="$(cd "$t" && AGY="$t/fake-agy" bash "$here/cross_check.sh" "$t/a.txt" "上長へのチャット")"; rc=$?
[[ $rc -eq 0 ]] && ok "済めば0" || ng "済めば0（$rc）"
[[ "$out" == *"バージョン"* ]] && ok "agy の出力をそのまま出す" || ng "agy の出力をそのまま出す"
grep -q $'1\t直した版を公開します。' "$t/prompt" && ok "対象の文に行番号を付けて渡す" || ng "対象の文に行番号を付けて渡す"
grep -q "上長へのチャット" "$t/prompt" && ok "読み手の一言を渡す" || ng "読み手の一言を渡す"
grep -q "## 1. 語" "$t/prompt" && ok "観点を渡す" || ng "観点を渡す"
grep -q "版	バージョン" "$t/prompt" && ok "語の表を渡す（単:は外す）" || ng "語の表を渡す（単:は外す）"
[[ "$(cat "$t/pwd")" != "$t" ]] && ok "呼んだ場所とは別の空の場所で動かす" || ng "呼んだ場所とは別の空の場所で動かす"

AGY="$t/none" bash "$here/cross_check.sh" "$t/a.txt" >/dev/null 2>&1; rc=$?
[[ $rc -eq 3 ]] && ok "agy が無ければ3" || ng "agy が無ければ3（$rc）"

printf '#!/usr/bin/env bash\necho boom >&2; exit 1\n' > "$t/bad-agy"; chmod +x "$t/bad-agy"
AGY="$t/bad-agy" bash "$here/cross_check.sh" "$t/a.txt" >/dev/null 2>"$t/err"; rc=$?
[[ $rc -eq 4 ]] && grep -q boom "$t/err" && ok "agy が失敗すれば4とエラーの行" || ng "agy が失敗すれば4（$rc）"

bash "$here/cross_check.sh" "$t/none.txt" >/dev/null 2>&1; rc=$?
[[ $rc -eq 2 ]] && ok "ファイルが無ければ2" || ng "ファイルが無ければ2（$rc）"

exit $fail

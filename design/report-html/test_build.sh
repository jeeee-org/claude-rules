#!/usr/bin/env bash
# build.sh のテスト：型がそのまま通る・無いファイルで止まる・外の読み込みで止まる・横のはみ出しで止まる
set -uo pipefail
here=$(cd "$(dirname "$0")" && pwd)
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
fail=0
check() { if [ "$2" = "$3" ]; then echo "ok  $1"; else echo "NG  $1（終わりの番号 $2、期待 $3）"; fail=1; fi; }

cp "$here/template.html" "$tmp/型.html"
"$here/build.sh" "$tmp/型.html" >/dev/null 2>&1; check "型がそのまま通る" $? 0
for f in screen-1280.png screen-500.png print.pdf print-1.png; do
  [ -s "$tmp/型-確認/$f" ] && echo "ok  $f ができる" || { echo "NG  $f が無い"; fail=1; }
done

"$here/build.sh" "$tmp/無い.html" >/dev/null 2>&1; check "無いファイルで止まる" $? 2

sed 's#</head>#<link rel="stylesheet" href="https://example.com/a.css"></head>#' "$here/template.html" > "$tmp/外.html"
"$here/build.sh" "$tmp/外.html" >/dev/null 2>&1; check "外の読み込みで止まる" $? 4

sed 's#</main>#<div style="width:2000px">広い</div></main>#' "$here/template.html" > "$tmp/広い.html"
"$here/build.sh" "$tmp/広い.html" >/dev/null 2>&1; check "横のはみ出しで止まる" $? 5

exit $fail

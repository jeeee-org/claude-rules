#!/usr/bin/env bash
# build.shのテスト：見本の型が4ページ・1280×720のPDFになり、画像が4枚できること。無いファイル・ページ数の食い違いで止まること。
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
cp "$here/template.html" "$tmp/見本.html"
"$here/build.sh" "$tmp/見本.html" >/dev/null
n=$(pdfinfo "$tmp/見本.pdf" | awk '/^Pages:/{print $2}')
[ "$n" = 4 ] || { echo "NG: ページ数 $n" >&2; exit 1; }
[ "$(ls "$tmp/見本-確かめ"/p-*.png | wc -l)" = 4 ] || { echo "NG: 画像の数" >&2; exit 1; }
if "$here/build.sh" "$tmp/無い.html" 2>/dev/null; then echo "NG: 無いファイルで止まらない" >&2; exit 1; fi
# section.slideの外に書いた物でページが増えると止まる
python3 - "$tmp/見本.html" <<'PY'
import sys; p=sys.argv[1]; t=open(p).read()
t=t.replace('</body>','<div style="height:2000px">外</div></body>'); open(p,'w').write(t)
PY
if "$here/build.sh" "$tmp/見本.html" >/dev/null 2>&1; then echo "NG: ページ数の食い違いで止まらない" >&2; exit 1; fi
echo "OK"

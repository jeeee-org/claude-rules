#!/usr/bin/env bash
# 報告の資料のHTML（1280×720のページを並べた物）をPDFにし、確かめ用に全ページを画像にする。
# 使い方: build.sh <資料.html> [画像の置き場]
#   PDFはHTMLと同じ所に同じ名前で。画像は置き場（既定はHTMLと同じ所の「<名前>-確かめ/」）にp-1.png…
# 終わりに、ページ数を出す。1280×720（960×540pt）でないページ、section.slideの数とページ数の食い違いは止まる。
# ページの中ではみ出した分は切れるだけで止まらないので、画像を見て確かめる。
set -euo pipefail
html=${1:?HTMLのパスを渡す}
[ -f "$html" ] || { echo "無い: $html" >&2; exit 2; }
dir=$(cd "$(dirname "$html")" && pwd); base=$(basename "$html" .html)
out=${2:-"$dir/$base-確かめ"}
chrome=${CHROME:-$(command -v google-chrome || command -v chromium || true)}
[ -n "$chrome" ] || { echo "Chromeが無い" >&2; exit 3; }
"$chrome" --headless=new --disable-gpu --no-pdf-header-footer \
  --print-to-pdf="$dir/$base.pdf" "file://$dir/$base.html" >/dev/null 2>&1
mkdir -p "$out"; rm -f "$out"/p-*.png
pdftoppm -r 72 -png "$dir/$base.pdf" "$out/p"
pages=$(pdfinfo "$dir/$base.pdf" | awk '/^Pages:/{print $2}')
bad=$(pdfinfo -f 1 -l "$pages" "$dir/$base.pdf" | awk '/^Page +[0-9]+ size:/{ if ($4!="960" || $6!="540") printf "%s ", $2 }')
echo "PDF: $dir/$base.pdf（${pages}ページ）"
echo "画像: $out/"
if [ -n "$bad" ]; then echo "大きさが1280×720でないページ: $bad" >&2; exit 4; fi
want=$(grep -o '<section class="slide"' "$dir/$base.html" | wc -l)
if [ "$pages" != "$want" ]; then echo "ページ数（$pages）がsection.slideの数（$want）と合わない" >&2; exit 5; fi

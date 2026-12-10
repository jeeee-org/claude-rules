#!/usr/bin/env bash
# 報告のHTMLを、画面の幅2つ（1280・500）の全体の画像と、A4縦のPDF（印刷の確認用）にする。
# 使い方: build.sh <報告.html> [画像の置き場]
#   置き場（既定はHTMLと同じ所の「<名前>-確認/」）に screen-1280.png・screen-500.png・print.pdf・print-N.png を作る。
# 止まる時: 2＝HTMLが無い、3＝Chromeが無い、4＝外のサイトから読み込む物がある（開く所によっては表示されない）、
#           5＝窓の幅1280か500で、ページが横にはみ出している（画像と印刷はできている）。
set -euo pipefail
html=${1:?HTMLのパスを渡す}
[ -f "$html" ] || { echo "無い: $html" >&2; exit 2; }
dir=$(cd "$(dirname "$html")" && pwd); base=$(basename "$html" .html)
out=${2:-"$dir/$base-確認"}
chrome=${CHROME:-$(command -v google-chrome || command -v chromium || true)}
[ -n "$chrome" ] || { echo "Chromeが無い" >&2; exit 3; }

ext=$(grep -o -E '(src|href)="https?://[^"]+"|@import[^;]*https?://[^;]+|url\(["'"'"']?https?://[^)]+\)' "$html" || true)
if [ -n "$ext" ]; then echo "外から読み込む物がある（1つのファイルで完結させる）:" >&2; echo "$ext" >&2; exit 4; fi

mkdir -p "$out"; rm -f "$out"/screen-*.png "$out"/print*.png "$out"/print.pdf
url="file://$dir/$base.html"
shot() {  # 幅 → 全体の画像（長めに撮って、下の余白を切る）。横にはみ出していれば印を返す
  local w=$1 png="$out/screen-$1.png"
  "$chrome" --headless=new --disable-gpu --hide-scrollbars --window-size="$w,14000" \
    --screenshot="$png" "$url" >/dev/null 2>&1
  python3 - "$png" <<'PY'
import sys
from PIL import Image
p = sys.argv[1]; im = Image.open(p).convert("RGB"); w, h = im.size
bg = im.getpixel((w - 1, h - 1)); px = im.load(); last = 0
for y in range(h - 1, -1, -8):
    if any(px[x, y] != bg for x in range(0, w, 3)):
        last = y; break
im.crop((0, 0, w, min(h, last + 60))).save(p)
print(f"{p}（高さ {min(h, last + 60)}px）")
PY
}
shot 1280; shot 500

# 横のはみ出し：写しに測る1行を足して開き、ページの横幅が窓の幅を超えていないかを見る
probe="$dir/.$base-測る.html"; trap 'rm -f "$probe"' EXIT
sed 's#</body>#<script>document.body.setAttribute("data-sw",document.documentElement.scrollWidth-document.documentElement.clientWidth)</script></body>#' "$html" > "$probe"
over=""
for w in 1280 500; do  # 画面の無いChromeは500より狭い窓を作れない
  sw=$("$chrome" --headless=new --disable-gpu --window-size="$w,900" --dump-dom "file://$probe" 2>/dev/null \
    | sed -n 's/.*data-sw="\(-\{0,1\}[0-9]*\)".*/\1/p' | head -1)
  echo "幅$w の窓で、横のはみ出し ${sw}px"
  [ "${sw:-0}" -gt 0 ] && over="$over $w"
done

"$chrome" --headless=new --disable-gpu --no-pdf-header-footer --print-to-pdf="$out/print.pdf" "$url" >/dev/null 2>&1
pdftoppm -r 60 -png "$out/print.pdf" "$out/print"
pages=$(pdfinfo "$out/print.pdf" | awk '/^Pages:/{print $2}')
echo "印刷: $out/print.pdf（A4 ${pages}ページ、画像は print-*.png）"
if [ -n "$over" ]; then echo "横にはみ出している窓の幅:$over（表や図の幅を見直す）" >&2; exit 5; fi

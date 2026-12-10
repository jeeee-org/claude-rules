#!/usr/bin/env bash
# 設定のファイルで見本を作り、検査し、ページの画像の一覧を出す。
# 実行：tools/作って見る.sh <設定.yaml> <出力のフォルダ> [台本.js] [元ネタ.md]（どれも相対でも絶対でもよい）
#   元ネタ.md を渡すと、台本と同じ場所の 構成.md も検査し（中身の形の列）、注意が0件の時に見直し役に見せる（出力のフォルダの 指摘.md。まだ無い時だけ見せ、あれば「扱い」が全部書かれたかを見る）
#   見直し役のモデルは環境変数 SLIDE_REVIEW_MODEL（既定 sonnet）。none なら見直し役を呼ばない（比べの測り用）
#   SLIDE_REVIEW_CMD があれば、claude の代わりにその命令を見直し役にする（頼みの文を標準入力に渡す。tools/見直し役に見せる.js の頭）
#   SLIDE_REVIEW_MODE=external なら、見直し役をここでは呼ばない（別の所で見直し役に見せて 指摘.md を書く）。
#   SLIDE_REVIEW_TOOL に道具の名前があれば、その道具を呼ぶように出す（アプリに組み込んだ時。例：review_slides）。
#   指摘.md がまだ無ければ、その道具を呼ぶように出して終わり方3。あれば今と同じく「扱い」が全部書かれたかを見る
#   SLIDE_OUTPUT=pdf なら「PDFだけで渡す」（11/27）。作り方は同じ（PPTXを作ってPDFにする）で、渡す物だけを 渡す/見本.pdf に置く。
#   発表者のノート（kit.notes）を使うと、PDFに入らないので注意を出す
# 終わり方：0＝済んだ、2＝作れたが注意が残っている、3＝見直し役の指摘の扱いが済んでいない、それ以外＝作れなかった
# 要るもの：
#   node_modules   このリポの直下で npm ci（または NODE_PATH に pptxgenjs・js-yaml・react・react-dom・react-icons・sharp のある node_modules）
#   soffice（LibreOffice）と pdftoppm（poppler）
#   PPTX_SKILL_DIR （任意）pptxスキルの場所。あれば validate.py で検査し、テーマの色もPPTXに書く
#   FONTCONFIG_FILE（任意）Meiryo UI を読ませる fontconfig。無いと別の書体で描かれ、字の幅がずれる
set -euo pipefail
HERE="$(cd "$(dirname "$0")/.." && pwd)"
# 型の node_modules を、どこから流しても読めるように（node -e や、型の外に置いた台本の require のため）
export NODE_PATH="$HERE/node_modules${NODE_PATH:+:$NODE_PATH}"
SETTINGS="$(realpath "${1:?設定.yaml を渡す}")"
OUT="$(mkdir -p "${2:?出力のフォルダを渡す}" && cd "$2" && pwd)"
SCRIPT="$(realpath "${3:-$HERE/見本の台本.js}")"
SRC="${4:-}"; [ -n "$SRC" ] && SRC="$(realpath "$SRC")"

echo "== 1. 設定の検査"
node "$HERE/tools/設定の検査.js" "$SETTINGS"

echo "== 2. 見本を作る"
node "$SCRIPT" "$OUT/見本.pptx" "$SETTINGS" 2>&1 | tee "$OUT/作る.log"
# 元ネタを渡した時（本番の資料）は、台本と同じ場所の構成表も見る（中身の形の列が全部の行にあるか）
if [ -n "$SRC" ]; then node "$HERE/tools/構成の検査.js" "$(dirname "$SCRIPT")/構成.md" | tee -a "$OUT/作る.log"; fi
WARN="$( (grep -c '^注意：' "$OUT/作る.log" || true) )"

if [ -n "${PPTX_SKILL_DIR:-}" ] && [ -f "$PPTX_SKILL_DIR/scripts/office/validate.py" ]; then
  echo "== 3. PPTXの検査"
  if command -v uv >/dev/null; then uv run -q --with defusedxml --with lxml python "$PPTX_SKILL_DIR/scripts/office/validate.py" "$OUT/見本.pptx"
  else python3 "$PPTX_SKILL_DIR/scripts/office/validate.py" "$OUT/見本.pptx"; fi
else
  echo "== 3. PPTXの検査は飛ばした（PPTX_SKILL_DIR が無い）"
fi

echo "== 4. 画像にする"
FACE="$(node -e 'console.log(require("js-yaml").load(require("fs").readFileSync(process.argv[1],"utf8")).font.face)' "$SETTINGS")"
# Noto Sans JP は、この機械では同じ字形の Noto Sans CJK JP で描かれる（fc-match が当てる）ので、無いとは言わない（11/27）
MATCHED="$( (fc-match -f '%{family}' "$FACE" 2>/dev/null || true) | sed 's/ CJK//' )"
if ! (fc-list : family 2>/dev/null || true) | grep -iF "$FACE" >/dev/null && ! printf '%s' "$MATCHED" | grep -iqF "$FACE"; then echo "参考：書体「$FACE」がこの機械に無い。画像は別の書体で描くので、字の幅が実物と少しずれる（台本では直せない）"; fi
if [ -n "${PPTX_SKILL_DIR:-}" ] && [ -f "$PPTX_SKILL_DIR/scripts/office/soffice.py" ]; then
  timeout 300 python3 "$PPTX_SKILL_DIR/scripts/office/soffice.py" --headless --convert-to pdf --outdir "$OUT" "$OUT/見本.pptx" >/dev/null 2>&1
else
  timeout 300 soffice --headless --convert-to pdf --outdir "$OUT" "$OUT/見本.pptx" >/dev/null 2>&1
fi
find "$OUT" -maxdepth 1 -name 'ページ-*.png' -delete
pdftoppm -r 50 -png "$OUT/見本.pdf" "$OUT/ページ"
# LibreOffice で開けて、全部のページが画像になったか（PPTXの検査を飛ばした時の、最低限の確かめ）
SLIDES="$(node -e 'require("jszip").loadAsync(require("fs").readFileSync(process.argv[1])).then((z)=>console.log(Object.keys(z.files).filter((f)=>/^ppt\/slides\/slide\d+\.xml$/.test(f)).length))' "$OUT/見本.pptx")"
PAGES="$(find "$OUT" -maxdepth 1 -name 'ページ-*.png' | wc -l)"
if [ "$SLIDES" != "$PAGES" ]; then echo "注意：PPTXは${SLIDES}枚、画像になったのは${PAGES}ページ。LibreOfficeで開けないページがある"; WARN=$((WARN+1)); fi
node "$HERE/tools/一覧の画像.js" "$OUT/一覧.png" 4 "$OUT"/ページ-*.png
if [ "${SLIDE_OUTPUT:-}" = "pdf" ]; then
  mkdir -p "$OUT/渡す" && rm -f "$OUT/渡す/"*.pptx && cp "$OUT/見本.pdf" "$OUT/渡す/見本.pdf"
  echo "できた：$OUT/見本.pdf・一覧.png（PDFだけで渡す：$OUT/渡す/見本.pdf。見本.pptx はPDFを作るための物で、渡さない）"
else
  echo "できた：$OUT/見本.pptx・見本.pdf・一覧.png"
fi
if [ "$WARN" -gt 0 ]; then
  echo "注意が${WARN}件残っている。台本を直して作り直す（このままでは終わりにしない）"
  exit 2
fi

if [ -n "$SRC" ] && [ "${SLIDE_REVIEW_MODEL:-}" = "none" ]; then
  echo "== 5. 見直し役は呼ばない設定（SLIDE_REVIEW_MODEL=none）。このまま終えてよい"
elif [ -n "$SRC" ]; then
  echo "== 5. 見直し役"
  REV="$OUT/指摘.md"
  if [ ! -f "$REV" ] && [ "${SLIDE_REVIEW_MODE:-}" = "external" ]; then
    if [ -n "${SLIDE_REVIEW_TOOL:-}" ]; then
      echo "見直し役にはまだ見せていない。見直し役の道具（$SLIDE_REVIEW_TOOL）に、元ネタ $SRC と資料 $OUT/見本.pptx を渡して $REV を作らせてから、もう一度流す（このままでは終わりにしない）"
    else
      echo "見直し役にはまだ見せていない。node $HERE/tools/見直し役に見せる.js --prompt-only $SRC $OUT/見本.pptx <頼み.txt> で頼みの文を作り、作った本人ではない見直し役に見せ、答えを --finish で $REV にしてから、もう一度流す（このままでは終わりにしない）"
    fi
    exit 3
  elif [ ! -f "$REV" ]; then
    node "$HERE/tools/見直し役に見せる.js" "$SRC" "$OUT/見本.pptx" "$REV"
  else
    echo "見直し役にはもう見せた（$REV）。もう一度は見せない"
  fi
  # 指摘の行：頭の列が枚目の数（見直し役は「5」とも「5枚目」とも書く）
  FOUND="$( (grep -cE '^\|[[:space:]]*[0-9]+(枚目)?[[:space:]]*\|' "$REV" || true) )"
  DONE="$(awk '/^## 扱い/{f=1;next} f && NF{n++} END{print n+0}' "$REV")"
  if [ "$DONE" -lt "$FOUND" ]; then
    echo "見直し役の指摘が${FOUND}件、扱いが${DONE}件。$REV の指摘を1件ずつ元ネタで確かめ、「扱い」に1件1行で書き、直したら作り直す（このままでは終わりにしない）"
    exit 3
  fi
  echo "見直し役の指摘${FOUND}件の扱いが済んだ"
fi

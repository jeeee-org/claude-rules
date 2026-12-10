#!/usr/bin/env bash
# 型を直した時に、決まった資料の組（見本・部品の使い方の例・例/確かめの組/*.js）を全部作り直し、注意の数を並べる。
# 前の出力を渡すと、資料ごとに「前と後.png」（直す前と後の一覧を左右に並べた画像）も作る。
# 実行：tools/確かめの組を作る.sh <設定.yaml> <出力のフォルダ> [前の出力のフォルダ]
# 要るもの：tools/作って見る.sh と同じ（NODE_PATH・soffice・pdftoppm、任意で PPTX_SKILL_DIR・FONTCONFIG_FILE）
set -euo pipefail
HERE="$(cd "$(dirname "$0")/.." && pwd)"
SETTINGS="$(realpath "${1:?設定.yaml を渡す}")"
OUT="$(mkdir -p "${2:?出力のフォルダを渡す}" && cd "$2" && pwd)"
BEFORE="${3:-}"; [ -n "$BEFORE" ] && BEFORE="$(cd "$BEFORE" && pwd)"

DECKS=("$HERE/見本の台本.js" "$HERE/例/部品の使い方の例.js")
for f in "$HERE"/例/確かめの組/*.js; do [ -e "$f" ] && DECKS+=("$f"); done

SUMMARY=()
for deck in "${DECKS[@]}"; do
  name="$(basename "$deck" .js)"
  echo "== $name"
  log="$OUT/$name.log"
  rc=0; "$HERE/tools/作って見る.sh" "$SETTINGS" "$OUT/$name" "$deck" >"$log" 2>&1 || rc=$?
  if [ "$rc" -eq 0 ] || [ "$rc" -eq 2 ]; then
    n="$( (grep -c '^注意：' "$log" || true) )"
    SUMMARY+=("$name：注意${n}件")
  else
    SUMMARY+=("$name：作れなかった（$log）")
    continue
  fi
  if [ -n "$BEFORE" ] && [ -f "$BEFORE/$name/一覧.png" ]; then
    node "$HERE/tools/前と後の画像.js" "$OUT/$name/前と後.png" "$BEFORE/$name/一覧.png" "$OUT/$name/一覧.png" >/dev/null
  fi
done

echo "== まとめ"
printf '%s\n' "${SUMMARY[@]}"
grep -h '^注意：' "$OUT"/*.log 2>/dev/null || true
[ -n "$BEFORE" ] && echo "前と後の画像：$OUT/<資料>/前と後.png"
exit 0

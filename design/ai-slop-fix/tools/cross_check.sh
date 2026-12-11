#!/usr/bin/env bash
# 別のAI（agy）に、同じ観点でAIスロップを見させる。指摘の一覧を標準出力へ出す（直した全文は求めない）。
#   tools/cross_check.sh <ファイル> [読み手の一言（例：上長へのチャット）]
# 環境変数：AGY（既定 agy）、AGY_TIMEOUT（秒、既定 300）、AGY_MODEL（空なら agy の既定）
# 終わりの番号：0＝済み、2＝使い方の誤り、3＝agy が無い、4＝agy が失敗・時間切れ
set -euo pipefail

here="$(cd "$(dirname "$0")/.." && pwd)"
file="${1:-}"
reader="${2:-業務の読み手（社内の上長・同僚、IT企業）}"
agy="${AGY:-agy}"
limit="${AGY_TIMEOUT:-300}"

if [[ -z "$file" || ! -f "$file" ]]; then
  echo "使い方：$0 <ファイル> [読み手の一言]" >&2
  exit 2
fi
if ! command -v "$agy" >/dev/null 2>&1; then
  echo "agy が見つからない（AGY=$agy）。別のAIの精査は飛ばした" >&2
  exit 3
fi

numbered="$(awk '{printf "%d\t%s\n", NR, $0}' "$file")"
viewpoints="$(cat "$here/観点.md")"
words="$(grep -v '^#' "$here/語の表.tsv" | cut -f1,2 | sed 's/^単://')"

prompt="あなたは日本語の文章の校閲者です。下の「対象の文」から、AIが書いたと分かる不自然さ（AIスロップ）を見つけてください。
読み手：${reader}

守ること：
- 文全体を書き直さない。指摘の一覧だけを出す。
- 元の文に無い事実・数字を足さない。画面の表示・コマンド・ファイル名・引用の中は直さない。
- 読み手の業界で普通の言葉（カタカナ語を含む）は、そのままでよい。
- 1行に1件、タブ区切りで「行番号<TAB>観点<TAB>該当の文字<TAB>直し案<TAB>理由（短く）」。観点は 語・文・組み立て・中身・記号・読み手 のどれか。
- 多くても30件。重要な物から並べる。1件も無ければ「なし」とだけ出す。
- 前置き・まとめ・Markdownの表は出さない。

見る観点：
${viewpoints}

普段の日本語で使わない語の例（左が語、右が置き換えの候補）：
${words}

対象の文（行番号<TAB>本文）：
${numbered}"

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
args=(-p "$prompt" --print-timeout "${limit}s" --disable-slash-commands)
[[ -n "${AGY_MODEL:-}" ]] && args+=(--model "$AGY_MODEL")

# 空の場所で動かす（agy は親のフォルダの AGENTS.md を読むため）
if ! out="$(cd "$work" && timeout "$((limit + 30))" "$agy" "${args[@]}" 2>"$work/err")"; then
  echo "agy が失敗した（時間切れか、エラー）：" >&2
  tail -5 "$work/err" >&2 || true
  exit 4
fi
printf '%s\n' "$out"

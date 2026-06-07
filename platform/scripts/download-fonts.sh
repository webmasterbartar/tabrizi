#!/usr/bin/env bash
# دانلود فونت‌های پروژه به platform/font/
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
FONT_DIR="$ROOT/font"
mkdir -p "$FONT_DIR"

YEKAN_BASE="https://cdn.jsdelivr.net/gh/AmirAbbasVafaee/persian-fonts-cdn@main/fonts/yekan-bakh"
for name in \
  YekanBakhFaNum-Thin \
  YekanBakhFaNum-Light \
  YekanBakhFaNum-Regular \
  YekanBakhFaNum-SemiBold \
  YekanBakhFaNum-Bold \
  YekanBakhFaNum-ExtraBold \
  YekanBakhFaNum-Black \
  YekanBakhFaNum-ExtraBlack
do
  echo "Yekan: $name"
  curl -fsSL "$YEKAN_BASE/$name.woff2" -o "$FONT_DIR/$name.woff2"
done

CSS_URL="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200&display=block"
UA="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
MS_URL=$(curl -fsSL -A "$UA" "$CSS_URL" | grep -oE 'https://fonts\.gstatic\.com/[^)]+\.woff2' | head -1)
if [[ -z "$MS_URL" ]]; then
  echo "Material Symbols woff2 URL not found" >&2
  exit 1
fi
echo "Material Symbols: $MS_URL"
curl -fsSL "$MS_URL" -o "$FONT_DIR/material-symbols-v39-latin-regular.woff2"

echo "Done. Files in $FONT_DIR"
ls -lh "$FONT_DIR"/*.woff2

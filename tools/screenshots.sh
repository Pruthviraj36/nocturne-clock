#!/usr/bin/env bash
# Regenerate the README images in docs/images (needs gjs and ImageMagick).
set -euo pipefail
cd "$(dirname "$0")/.."
OUT=docs/images
mkdir -p "$OUT"
gjs -m tools/screenshots.js "$OUT"
# 480 ms flip over 24 frames = 2cs per frame; hold before and after.
convert -loop 0 \
  -delay 120 "$OUT/flip-00.png" \
  -delay 2 "$OUT"/flip-0[1-9].png "$OUT"/flip-1[0-9].png "$OUT"/flip-2[0-2].png \
  -delay 150 "$OUT/flip-23.png" \
  -layers Optimize "$OUT/flip.gif"
# Six-frame strip of the motion, as a static PNG.
convert "$OUT"/flip-0{0,4,7,9}.png "$OUT"/flip-1{3,8}.png +append -resize 50% "$OUT/flip-sequence.png"
rm -f "$OUT"/flip-[0-9][0-9].png
echo "Images written to $OUT"

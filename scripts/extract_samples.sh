#!/usr/bin/env bash
# Reproduce the temporary demo sources in samples/ from docs/reference/demo.mp4.
#
# Each scenario takes one frame at a fixed timestamp, crops only the camera
# region of the slide / device screen (a 16:9 sub-rectangle, never stretched)
# and scales it to 1280x720. These frames still carry the client's baked-in
# overlays; see samples/README.md. tray_post_sinter is a plain copy of
# docs/reference/sample-tray.png.
#
# Usage: scripts/extract_samples.sh   (run from anywhere; needs ffmpeg)
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
VIDEO="$ROOT/docs/reference/demo.mp4"
SAMPLES="$ROOT/samples"
OUT_W=1280
OUT_H=720

# scenario | timestamp (s) | crop w:h:x:y in the 1280x720 video frame
#  - detection slides: camera image occupies x 40..639, y 80..679 (600x600)
#  - device camera screen: camera view occupies x 26..772, y 246..666
SCENARIOS=(
  "tray_pre_sinter|10|592:333:44:325"
  "hand_in_chamber|25|592:333:44:300"
  "stack_ok|57|736:414:32:248"
  "stack_too_tall|67|736:414:32:248"
  "stack_off_seat|78|736:414:32:248"
)

for row in "${SCENARIOS[@]}"; do
  IFS='|' read -r key t crop <<<"$row"
  mkdir -p "$SAMPLES/$key"
  ffmpeg -loglevel error -y -ss "$t" -i "$VIDEO" -frames:v 1 \
    -vf "crop=$crop,scale=$OUT_W:$OUT_H:flags=lanczos" \
    -map_metadata -1 -fflags +bitexact -flags:v +bitexact \
    "$SAMPLES/$key/source.png"
  echo "$key: t=${t}s crop=$crop -> samples/$key/source.png"
done

mkdir -p "$SAMPLES/tray_post_sinter"
cp "$ROOT/docs/reference/sample-tray.png" "$SAMPLES/tray_post_sinter/source.png"
echo "tray_post_sinter: copied docs/reference/sample-tray.png"

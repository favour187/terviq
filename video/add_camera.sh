#!/usr/bin/env bash
# Usage: ./add_camera.sh your_camera.mp4 [output.mp4]
# Puts your video in the bottom-right corner (about 22% of the width) over the screen tour.
set -euo pipefail
CAM="${1:?Give your camera video file}"
OUT="${2:-terviq_tour_with_camera.mp4}"
HERE="$(cd "$(dirname "$0")" && pwd)"
FF="${FFMPEG:-ffmpeg}"
"$FF" -y -i "$HERE/terviq_tour_screen.mp4" -i "$CAM" -filter_complex \
 "[1:v]scale=426:-2,setsar=1[cam];[0:v][cam]overlay=W-w-24:H-h-24:shortest=1[v]" \
 -map "[v]" -map "1:a?" -c:v libx264 -preset medium -crf 20 -pix_fmt yuv420p -c:a aac -shortest -movflags +faststart "$OUT"
echo "wrote $OUT"

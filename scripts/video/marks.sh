#!/usr/bin/env bash
#
# Where the frame sequence changes state, so the stills can be cut at the right
# frame instead of a guessed one.
#
#   scripts/video/marks.sh <framesDir>
#
# Reads one pixel from a corner of every frame. The backdrop is a full-bleed
# sweep, so a backdrop change moves that pixel and nothing else does — which
# makes the corner a cheap, exact marker for the four-backdrop beat.
set -euo pipefail

FRAMES="${1:?frames directory}"

ffmpeg -v error -pattern_type glob -i "$FRAMES/*.png" \
  -vf "crop=160:160:0:0,scale=1:1" -f rawvideo -pix_fmt rgb24 - |
  python3 -c '
import sys

data = sys.stdin.buffer.read()
pixels = [tuple(data[i:i + 3]) for i in range(0, len(data), 3)]

runs = []
previous = None
for index, pixel in enumerate(pixels):
    # Quantised, or dithering in the gradient splits one backdrop into dozens
    # of runs.
    key = tuple(v // 6 for v in pixel)
    if key != previous:
        runs.append([index, pixel, 1])
        previous = key
    else:
        runs[-1][2] += 1

print(f"{len(pixels)} frames")
for start, pixel, length in runs:
    if length >= 25:
        print(f"  frames {start:5d}-{start + length - 1:<5d} ({length:4d})  rgb{pixel}  mid={start + length // 2}")
'

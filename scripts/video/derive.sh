#!/usr/bin/env bash
#
# Everything that is cut out of the two frame sequences.
#
#   scripts/video/derive.sh <wideFrames> <tallFrames> <outDir>
#
# Frame numbers for the stills are read out of the sequences rather than
# guessed: `scripts/video/marks.sh` prints where the backdrop changes.
set -euo pipefail

WIDE="${1:?wide frames directory}"
TALL="${2:?tall frames directory}"
OUT="${3:?output directory}"

: "${POSTER:=870}"
: "${PLUM:=1360}"
: "${MIDNIGHT:=1205}"
: "${ASH:=1258}"
: "${SAGE:=1311}"
: "${LOOP_FROM:=55}"
: "${LOOP_TO:=205}"

f() { printf '%s/%05d.png' "$1" "$2"; }

mkdir -p "$OUT"
here="$(cd "$(dirname "$0")" && pwd)"

echo "16:9"
"$here/encode.sh" "$WIDE" "$OUT/beads-demo-16x9.mp4" 60 >/dev/null

echo "9:16"
"$here/encode.sh" "$TALL" "$OUT/beads-demo-9x16.mp4" 60 >/dev/null

# A square cut of the one thing that needs no explaining: a bead dropped on the
# wire, its twin mirrored onto the other arm, both sliding down to knock against
# what is already there.
#
# 1032 wide is not arbitrary — it is the gutter between the inspector on the
# left and the settings panel on the right, which is the widest square that
# clears both. The phone frames were the obvious source and are worse: there,
# the island sits directly over the arm the bead falls down.
echo "loop"
ffmpeg -y -hide_banner -loglevel error \
  -framerate 60 -pattern_type glob -i "$WIDE/*.png" \
  -f lavfi -i anullsrc=channel_layout=stereo:sample_rate=48000 -shortest \
  -vf "select='between(n\,$LOOP_FROM\,$LOOP_TO)',crop=1032:1032:420:0,scale=1080:1080,setpts=N/60/TB" \
  -c:v libx264 -profile:v high -preset slow -crf 17 -pix_fmt yuv420p \
  -c:a aac -b:a 128k -movflags +faststart \
  "$OUT/beads-demo-loop.mp4"

echo "poster"
ffmpeg -y -hide_banner -loglevel error -i "$(f "$WIDE" "$POSTER")" \
  -q:v 2 "$OUT/beads-demo-poster.jpg"

# The same strand under four of the twelve backdrops, as one still: the thing
# the four-cut sequence says in the video, in a form that survives being a
# thumbnail.
echo "backdrops"
ffmpeg -y -hide_banner -loglevel error \
  -i "$(f "$WIDE" "$PLUM")" -i "$(f "$WIDE" "$MIDNIGHT")" \
  -i "$(f "$WIDE" "$ASH")" -i "$(f "$WIDE" "$SAGE")" \
  -filter_complex "[0][1]hstack[t];[2][3]hstack[b];[t][b]vstack,scale=1920:1080" \
  -q:v 2 "$OUT/beads-demo-backdrops.jpg"

ls -la "$OUT"

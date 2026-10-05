#!/usr/bin/env bash
#
# Frames -> a file X will accept and not re-crush.
#
#   scripts/video/encode.sh <framesDir> <out.mp4> [fps]
#
# H.264 High + yuv420p because that is what the timeline decodes without
# re-transcoding; faststart so the moov atom is at the front and the video
# starts on the first packet instead of after the whole download. The silent
# AAC track is deliberate: X treats a track-less file as an animated GIF and
# re-encodes it harder.
set -euo pipefail

FRAMES="${1:?frames directory}"
OUT="${2:?output file}"
FPS="${3:-60}"

ffmpeg -y -hide_banner -loglevel error \
  -framerate "$FPS" -pattern_type glob -i "$FRAMES/*.png" \
  -f lavfi -i anullsrc=channel_layout=stereo:sample_rate=48000 \
  -shortest \
  -c:v libx264 -profile:v high -level 4.2 -preset slow \
  -crf 17 -maxrate 16M -bufsize 32M \
  -pix_fmt yuv420p -color_primaries bt709 -color_trc bt709 -colorspace bt709 \
  -x264-params "keyint=120:min-keyint=60:scenecut=0" \
  -c:a aac -b:a 128k \
  -movflags +faststart \
  "$OUT"

printf '%s  %s\n' "$(du -h "$OUT" | cut -f1)" "$OUT"
ffprobe -v error -select_streams v:0 \
  -show_entries stream=width,height,r_frame_rate,nb_frames,profile \
  -show_entries format=duration -of default=noprint_wrappers=1 "$OUT"

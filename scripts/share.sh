#!/bin/sh
# share.sh <name> [song file] [song start in seconds], inside a recap folder.
# Writes a phone copy under 28 MB. With a song, first writes out/trip-<name>-music.mp4 and copies that.
set -e
W=${TRAVEL_RECAP_DIR:-$PWD}
S=$(cd "$(dirname "$0")" && pwd)
[ -n "$1" ] || { echo "usage: share.sh <name> [song file] [song start in seconds]"; exit 1; }
V=$W/out/trip-$1.mp4
[ -f "$V" ] || { echo "No $V. Run build.sh $1 first"; exit 1; }
MB=28
D=$(ffprobe -v error -select_streams v:0 -show_entries stream=duration -of default=nw=1:nk=1 "$V")

if [ -n "$2" ]; then
  [ -f "$2" ] || { echo "No song at $2"; exit 1; }
  at=${3:-0}
  L=$(ffprobe -v error -show_entries format=duration -of default=nw=1:nk=1 "$2")
  awk "BEGIN { exit !($L - $at >= $D) }" || { echo "The song has $L s and starts at $at s, too short for a $D s video"; exit 1; }
  M=$W/out/trip-$1-music.mp4
  ffmpeg -nostdin -v error -y -i "$V" -ss "$at" -i "$2" -map 0:v:0 -map 1:a:0 -c:v copy \
    -af "loudnorm=I=-14:TP=-1.5:LRA=11,afade=t=in:d=0.3,afade=t=out:st=$(awk "BEGIN { print $D - 5 }"):d=5" \
    -ar 48000 -c:a aac -b:a 192k -t "$D" -movflags +faststart "$M"
  "$S/cover.sh" "$M"
  V=$M
fi

# The size sets the bitrate. The 5% margin covers rate control overshoot, and 128 is the audio.
rate=$(awk "BEGIN { r = int($MB * 8000 * 0.95 / $D - 128); print (r > 7000 ? 7000 : r) }")
O=${V%.mp4}-phone.mp4
# hvc1 is the tag Apple players need for HEVC.
ffmpeg -nostdin -v error -y -i "$V" -map 0:v:0 -map 0:a:0 -c:v libx265 -preset fast -x265-params log-level=error -tag:v hvc1 \
  -b:v "${rate}k" -maxrate "$((rate * 2))k" -bufsize "$((rate * 4))k" \
  -pix_fmt yuv420p -c:a aac -b:a 128k -movflags +faststart "$O"
"$S/cover.sh" "$O"
size=$(wc -c < "$O")
[ "$size" -le $((MB * 1000000)) ] || { echo "$O is $size bytes, over $MB MB"; exit 1; }
echo "$O, $((size / 1000000)) MB"

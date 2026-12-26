#!/bin/sh
# cover.sh <video.mp4>... Embeds the first frame, which render.mjs makes the closing card, as cover art. Safe to run again.
set -e
for V in "$@"; do
  J=${V%.mp4}-cover-$$.jpg T=${V%.mp4}-part-$$.mp4
  ffmpeg -nostdin -v error -y -i "$V" -map 0:v:0 -frames:v 1 -q:v 3 "$J"
  ffmpeg -nostdin -v error -y -i "$V" -i "$J" -map 0:v:0 -map 0:a:0 -map 1:v:0 -c copy -disposition:v:1 attached_pic -movflags +faststart "$T"
  mv "$T" "$V"; rm "$J"
done

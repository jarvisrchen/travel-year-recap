#!/bin/sh
# build.sh 2026, inside a recap folder. Checks the trip, renders it, writes the phone copy and the contact sheet, and scans for bad frames
set -e
W=${TRAVEL_RECAP_DIR:-$PWD}
S=$(cd "$(dirname "$0")" && pwd)
[ -f "$W/places.js" ] || { echo "$W is not a recap folder. cd into one, or make one with $S/setup.sh"; exit 1; }
cd "$W"
V=out/trip-$1.mp4
node "$S/check.mjs" "$1"
node "$S/render.mjs" "$1"
S=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$V")
ffmpeg -nostdin -v error -y -i "$V" -vf "scale=720:-2,fps=30" -c:v libx264 -preset medium -b:v 2700k -maxrate 4500k -bufsize 6000k \
  -pix_fmt yuv420p -c:a aac -b:a 32k -movflags +faststart "out/trip-$1-phone.mp4" & phone=$!
ffmpeg -nostdin -v error -y -i "$V" -vf "fps=52/$S,scale=180:-1,tile=13x4" -frames:v 1 "out/contact-$1.jpg" & contact=$!
scan=$(ffmpeg -nostdin -hide_banner -i "$V" -vf "scale=270:-1,blackdetect=d=0.05,freezedetect=n=0.0002:d=0.3" -an -f null - 2>&1) || { echo "$scan"; exit 1; }
wait $phone
wait $contact
ls -l "$V" "out/trip-$1-phone.mp4"
bad=$(echo "$scan" | awk '/black_start|freeze_start/')
[ -z "$bad" ] || { echo "BLACK OR FROZEN FRAMES"; echo "$bad"; exit 1; }
echo "$S s, no black or frozen frames. Look at out/contact-$1.jpg"

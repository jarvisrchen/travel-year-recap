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
D=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$V")
"$S/share.sh" "$1" & phone=$!
ffmpeg -nostdin -v error -y -i "$V" -vf "fps=52/$D,scale=180:-1,tile=13x4" -frames:v 1 "out/contact-$1.jpg" & contact=$!
scan=$(ffmpeg -nostdin -hide_banner -i "$V" -vf "scale=270:-1,blackdetect=d=0.05,freezedetect=n=0.0002:d=0.3" -an -f null - 2>&1) || { echo "$scan"; exit 1; }
wait $phone
wait $contact
"$S/cover.sh" "$V"
ffmpeg -nostdin -v error -y -i "$V" -map 0:v:0 -frames:v 1 -q:v 2 "out/cover-$1.jpg"
ls -l "$V" "out/trip-$1-phone.mp4"
bad=$(echo "$scan" | awk '/black_start|freeze_start/')
[ -z "$bad" ] || { echo "BLACK OR FROZEN FRAMES"; echo "$bad"; exit 1; }
echo "$D s, no black or frozen frames. Look at out/contact-$1.jpg"

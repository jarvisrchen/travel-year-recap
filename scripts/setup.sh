#!/bin/sh
# setup.sh <folder>  makes a recap folder with starter files, borders and globe maps. Safe to run again: it keeps what is there.
set -e
S=$(cd "$(dirname "$0")" && pwd)
D=${1:?usage: setup.sh <folder>}
missing=
for c in node npm ffmpeg ffprobe python3 curl rsync; do command -v $c >/dev/null || missing="$missing $c"; done
ffmpeg -hide_banner -encoders 2>/dev/null | grep -q libx265 || missing="$missing ffmpeg-with-libx265"
python3 -c 'import PIL' 2>/dev/null || missing="$missing Pillow(pip3 install Pillow)"
[ -d "/Applications/Google Chrome.app" ] || command -v google-chrome >/dev/null || missing="$missing Google-Chrome"
[ -z "$missing" ] && echo "Tools found" || { echo "Install first:$missing"; exit 1; }
mkdir -p "$D"
rsync -a --ignore-existing "$S/../template/" "$D/"
cd "$D"
mkdir -p downloads out assets/map assets/photos
[ -d "$S/node_modules" ] || npm ci --prefix "$S" --no-audit --no-fund
N=https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson
for g in ne_50m_admin_0_boundary_lines_land ne_50m_admin_1_states_provinces_lines; do
  [ -s assets/geo/$g.geojson ] || curl -sfL -m 120 -o assets/geo/$g.geojson $N/$g.geojson
done
python3 "$S/routes.py"
python3 "$S/maps.py"
echo "Ready: $D"
echo "Next: cd $D && $S/build.sh example"

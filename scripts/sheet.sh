#!/bin/sh
# sheet.sh 2026 1,5.5,9, inside a recap folder. Renders those times and tiles them into out/sheet.jpg, eight across
W=${TRAVEL_RECAP_DIR:-$PWD}
S=$(cd "$(dirname "$0")" && pwd)
[ -f "$W/places.js" ] || { echo "$W is not a recap folder. cd into one, or make one with $S/setup.sh"; exit 1; }
cd "$W"
rm -f out/still-*.jpg && node "$S/render.mjs" "$1" --stills "$2" || exit 1
python3 - "$2" <<'P'
import sys
from PIL import Image
ts = [float(x) for x in sys.argv[1].split(',')]
ims = [Image.open(f'out/still-{t:g}.jpg').resize((270, 480)) for t in ts]
sheet = Image.new('RGB', (270 * min(8, len(ims)), 480 * -(-len(ims) // 8)))
for i, im in enumerate(ims):
    sheet.paste(im, (270 * (i % 8), 480 * (i // 8)))
sheet.save('out/sheet.jpg', quality=90)
P

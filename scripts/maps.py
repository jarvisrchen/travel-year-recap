"""Run inside a recap folder. Builds the globe images in assets/map from NASA's July Blue Marble, downloading what is missing into downloads/.
The base map is about 2 km per pixel. Each box in assets/geo/patches.json gets a sharp 500 m patch. Northern hemisphere only."""
import json, os, urllib.request
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
os.chdir(os.environ.get('TRAVEL_RECAP_DIR', '.'))
assert os.path.exists('places.js'), 'not a recap folder'
NASA = 'https://assets.science.nasa.gov/content/dam/science/esd/eo/images/bmng/bmng-topography-bathymetry/july/'
BASE = 'world.topo.bathy.200407.3x21600x10800.jpg'
PPD = 240  # pixels per degree in the 500 m tiles
ORIGIN = {'A1': -180, 'B1': -90, 'C1': 0, 'D1': 90}
PATCHES = json.load(open('assets/geo/patches.json'))  # name: west, east, south, north
for name, (w, e, s, n) in PATCHES.items():
    assert s >= 0, f'{name} is south of the equator, which needs the A2 to D2 tiles'
os.makedirs('downloads', exist_ok=True); os.makedirs('assets/map', exist_ok=True)
def overlaps(tile, w, e):
    return max(w, ORIGIN[tile]) < min(e, ORIGIN[tile] + 90)
need = [BASE] + [f'world.topo.bathy.200407.3x21600x21600.{t}.jpg' for t in ORIGIN if any(overlaps(t, w, e) for w, e, s, n in PATCHES.values())]
def fetch(f):
    if not os.path.exists(f'downloads/{f}'):
        print('downloading', f)
        urllib.request.urlretrieve(NASA + f, f'downloads/{f}.part'); os.rename(f'downloads/{f}.part', f'downloads/{f}')
with ThreadPoolExecutor(5) as pool:
    list(pool.map(fetch, need))
if not os.path.exists('assets/map/east.jpg'):
    world = Image.open(f'downloads/{BASE}')
    world.crop((0, 0, 10800, 10800)).save('assets/map/west.jpg', quality=93)
    world.crop((10800, 0, 21600, 10800)).save('assets/map/east.jpg', quality=93)

def crop(tile):
    im = None
    out = []
    for name, (w, e, s, n) in PATCHES.items():
        if not overlaps(tile, w, e):
            continue
        lo, hi = max(w, ORIGIN[tile]), min(e, ORIGIN[tile] + 90)
        im = im or Image.open(f'downloads/world.topo.bathy.200407.3x21600x21600.{tile}.jpg')
        box = [(lo - ORIGIN[tile]) * PPD, (90 - n) * PPD, (hi - ORIGIN[tile]) * PPD, (90 - s) * PPD]
        out.append((name, (lo - w) * PPD, im.crop(box)))
    return out

with ThreadPoolExecutor(4) as pool:
    pieces = [p for tile in pool.map(crop, ORIGIN) for p in tile]
for name, (w, e, s, n) in PATCHES.items():
    canvas = Image.new('RGB', ((e - w) * PPD, (n - s) * PPD))
    for piece, x, im in pieces:
        if piece == name:
            canvas.paste(im, (x, 0))
    canvas.save(f'assets/map/patch-{name}.jpg', quality=93)
    print(name, canvas.size)

"""Run inside a recap folder. Adds the drives in assets/geo/drives.json to assets/geo/roads.json, using the public OSRM server.
Existing routes are kept, so delete an entry from roads.json to refetch it. Rail lines are traced by hand in drives.json."""
import json, os, urllib.request
os.chdir(os.environ.get('TRAVEL_RECAP_DIR', '.'))
assert os.path.exists('places.js'), 'not a recap folder'
cfg = json.load(open('assets/geo/drives.json'))
out = json.load(open('assets/geo/roads.json')) if os.path.exists('assets/geo/roads.json') else {}
out.update({name: {'points': points} for name, points in cfg.get('rail', {}).items()})
for name, stops in cfg['drives'].items():
    if name in out:
        continue
    q = ';'.join('%f,%f' % tuple(cfg['points'][s]) for s in stops)
    with urllib.request.urlopen(f'https://router.project-osrm.org/route/v1/driving/{q}?overview=full&geometries=geojson', timeout=30) as r:
        route = json.load(r)['routes'][0]
    pts = route['geometry']['coordinates']
    step = max(1, len(pts) // 400)
    out[name] = {'miles': round(route['distance'] / 1609.344, 1), 'points': [[round(x, 4), round(y, 4)] for x, y in pts[::step] + [pts[-1]]]}
    print(name, out[name]['miles'], 'miles')
json.dump(out, open('assets/geo/roads.json', 'w'))

// node check.mjs 2026, inside a recap folder. Checks the trip data: legs chain, files exist, totals match the verified flight list.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { flightMiles as distance } from './distance.js';
const WORK = resolve(process.env.TRAVEL_RECAP_DIR ?? process.cwd());
if (!existsSync(join(WORK, 'places.js'))) throw new Error(`${WORK} is not a recap folder. cd into one, or make one with setup.sh`);
process.chdir(WORK);
const load = (p) => import(pathToFileURL(join(WORK, p)).href);
const { PLACES } = await load('places.js');
const { LEGS, EXPECT } = await load(`trips/${process.argv[2]}.js`);
const flightMiles = (leg) => distance(leg, PLACES);
const roads = JSON.parse(readFileSync('assets/geo/roads.json'));
LEGS.forEach((l, i) => {
  assert(PLACES[l.from] && PLACES[l.to], `leg ${i}: unknown place`);
  if (i) assert.equal(LEGS[i - 1].to, l.from, `leg ${i} does not start where leg ${i - 1} ended`);
  if (l.photo) assert(existsSync(`assets/photos/${l.photo}.jpg`), `missing photo ${l.photo}`);
  if (l.by !== 'plane') assert(roads[l.road], `leg ${i}: missing road ${l.road}`);
});
const flights = LEGS.filter((l) => l.by === 'plane');
assert.equal(flights.length, EXPECT.flights);
const miles = flights.reduce((n, l) => n + flightMiles(l), 0);
assert(Math.abs(miles - EXPECT.miles) < 5, `flight miles ${miles}`);
console.log(`ok: ${LEGS.length} legs, ${flights.length} flights, ${Math.round(miles)} miles, ${LEGS.filter((l) => l.photo).length} photos`);

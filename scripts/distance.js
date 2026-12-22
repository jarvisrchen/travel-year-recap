// Great-circle distance between places, in radians and in miles.
const RAD = Math.PI / 180;
export function angle([la1, lo1], [la2, lo2]) {
  const s = Math.sin(((la2 - la1) * RAD) / 2) ** 2 + Math.cos(la1 * RAD) * Math.cos(la2 * RAD) * Math.sin(((lo2 - lo1) * RAD) / 2) ** 2;
  return 2 * Math.asin(Math.sqrt(s));
}
export const EARTH_MILES = 3958.8;
export const flightMiles = (leg, places) => (leg.by === 'plane' ? angle(places[leg.milesFrom ?? leg.from].at, places[leg.milesTo ?? leg.to].at) * EARTH_MILES : 0);

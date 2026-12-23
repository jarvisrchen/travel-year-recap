// One recap as data. Legs must chain: each one starts where the previous one ended.
export const TITLE = 'Example';
export const SUBTITLE = 'OUR TRIP EAST'; // optional, defaults to OUR YEAR IN TRAVEL
// export const CONNECTIONS = ['newyork']; // optional, places where you only changed planes, left out of the country count
// export const FINALE = [20, -175]; // optional [lat, lon] the closing globe faces, when the default hides most routes
// Counted by hand from the evidence, so check.mjs catches a leg that is missing or mistyped.
export const EXPECT = { flights: 2, miles: 5275 };

// by: plane, car, train or ship. Cars, trains and ships need a `road` from assets/geo/drives.json.
// `secs` is travel time on screen. `photo` is assets/photos/<photo>.jpg and holds the camera at the destination.
// `photoDate` is the date on the photo card, when it differs from `date`.
// `crop: [centerX, centerY, zoom]` zooms the photo toward the people. `milesFrom` and `milesTo` count miles from or to another airport than the marker.
export const LEGS = [
  { from: 'sanfrancisco', to: 'newyork', by: 'plane', date: 'May 2', secs: 2.4, photo: 'example/newyork' },
  { from: 'newyork', to: 'boston', by: 'car', road: 'nyc-boston', date: 'May 5', secs: 1.4, photo: 'example/boston' },
  { from: 'boston', to: 'sanfrancisco', by: 'plane', date: 'May 9', secs: 2.2, photo: 'example/sanfrancisco' },
];

---
name: travel-year-recap
description: "Make a vertical globe travel recap video, with planes on arcs, drives on real roads, a photo at each stop and a closing stats card. Finds a year's or a trip's flights and drives in the user's calendars, email and Google Photos, picks a photo per stop, and renders the video locally. Trigger on 'make my 2027 travel recap', 'year in travel video', 'flight globe video', 'add this trip to my recap', 'swap the photo for <stop>', or 'I didn't see a photo for <stop>'."
---

# Travel year recap

The code is in `scripts/` next to this file. The user's data lives in a recap folder: places, trips, photos and videos.
Every script works on the current folder, or on `$TRAVEL_RECAP_DIR` when that is set.

```sh
S=<this skill's folder>/scripts
cd <recap folder>
```

**Find the recap folder first.** Look for a `NOTES.md` beside a `places.js` in a folder the user names, or in their memory or agent notes. Read `NOTES.md` before anything else: it holds their home, who should be in the photos, where to look and where the record goes, and it overrides the defaults below.
If there is none, ask where to put one and run `$S/setup.sh <folder>`. It checks the tools, copies a starter folder, downloads map images and borders, and needs no account. Then fill in `NOTES.md` with the user.

Needs macOS or Linux with Google Chrome, Node, ffmpeg, Python 3 with Pillow, curl and rsync. `setup.sh` names anything missing. Offer to install what is missing, and wait for a yes.

**Lead the user through it.** They may never have used a terminal. Ask for one thing at a time in plain words, show an example reply such as "Yes" or "Swap Tokyo for one with all of us", and run every command and file edit yourself. End each stage with what is done and what you need next.

| Stage | Result | Gate |
|---|---|---|
| 1. Route | Every flight and drive, each with its evidence | None |
| 2. Photos | One pick per stop, seen at full size | The user approves the route, picks and downloads in one message |
| 3. Video | `out/trip-<name>.mp4` and a phone copy | The user approves the photo sheet before the full render |
| 4. Record | A record of the trip and its sources | None |

**Small change to a finished recap**, such as a photo swap or a missing drive home: edit `trips/<name>.js`, send the changed seconds from `sheet.sh` for a yes, run `build.sh`, and update the record.

**Missing a connector or a browser tool?** Carry on without it. Each stage below has a manual route, and the user can mix them. Ask once, in one message, for whatever is missing: the list of trips, a folder of photos, or both. Do not make the user install anything to continue.

## 1. Find the route

Use the agent's mail and calendar connectors, or whatever mail and calendar access the user gives.

**Without them**, ask for a list with a date, from, to and flight, drive, train or ship on each line. Booking PDFs, screenshots and calendar exports work too. The user's list is the evidence, so skip steps 1 to 3 below. Still close the route, and ask about any gap, a missing way home, or a connection.

1. List every calendar, then search each one for the period, including shared family calendars. Search `flight` and `✈️`, then read the whole weeks around each trip. List one month at a time, because a whole year of events overflows the tool's output.
2. Search mail for confirmations by airline sender and by words such as `itinerary`, `e-ticket` and `confirmation code`. Repeat with local airlines, trains, hotels and rental cars for trips abroad.
3. Check each leg against photos taken that day. An airport, plane or boarding pass photo settles it.
4. Look for drives, trains and cruises too. Hotel stays, weddings and photos in another city with no flight mean a road trip. Ask the user about any gap.
5. Close the route. Every leg starts where the last one ended, and every trip includes the way home.

- A calendar event is a plan. Search for cancellations and rebookings before counting it.
- A booking that names other travelers does not show that the user flew. Photos do.
- Album names often carry exact days.
- A trip only one person took, such as a work trip, is the user's call. Ask before counting it.
- Keep a list of what was left out and why, and of what is still unconfirmed. Never fill a missing flight number with a guess.

## 2. Pick the photos

**Without a browser tool or Google Photos**, ask for a folder of photos from any app or phone.

1. If files are named after stops, such as `tokyo.jpg`, use those picks. Otherwise read each photo's date from its EXIF data and match it to the stops. Ask about photos with no date, because messaging apps strip it.
2. Convert iPhone `.heic` files first. On a Mac, run `sips -s format jpeg in.heic --out out.jpg`. On Linux, ask for JPEGs.
3. Look at each likely pick at full size, and choose by the order below.
4. Copy the picks and leave the user's folder as it was. The `ffmpeg` command after the gate shrinks them.
5. A stop with no photo is fine. Leave `photo` out of its leg. If the user wants no photos, skip this stage.

The gate still applies, without the download request.

**With Google Photos**, work through a browser tool signed in as the user, such as Claude in Chrome. Read only: change no album, caption or photo.

1. Open `https://photos.google.com/albums`. Paste `google-photos.js` from this skill's folder into the page and run `await tr.albums(/2027/)`. It prints 20 album names at a time, so run `await tr.albums(/2027/, 20)` for the next page. It keeps the links inside the tab. Never print or save share links, because anyone holding one can open the album.
2. Run `tr.go('<exact album name>')`, wait 5 seconds, paste the file again, and run `await tr.sheet(/Mar 4/)`. Screenshot the numbered grid.
3. Open each likely pick with `await tr.open(/Mar 4, 2027, 8:36:12 PM/)` and look at it full size. A thumbnail hides closed eyes and cut-off faces, and it can hide a person at the edge. Press `i` to see who is in it.

- Paste the file again after every page load. The page blocks `eval`, so the helpers cannot be stored in the tab.
- Run one helper per call. Each one scrolls the whole album, and two in one call can pass the browser tool's 45 second limit.
- `tr.sheet` leaves videos out and says how many. An album that returns 0 photos may hold only videos.
- When no album covers a trip, search Google Photos for the place or the date, such as `Portland January 2025` or `September 2 2025`. The helpers work on search results too.

Look through the user's favorites first. Open the Favorites tile on `https://photos.google.com/albums`, scroll to the year, and match the dates to the stops. Then use the day albums for stops with no favorite. Prefer a photo where they are doing something over one where they stand and pose.

Pick in this order:

1. Everyone `NOTES.md` names, in one shot, with clear faces.
2. A place anyone would recognize behind them.
3. Portrait, or a landscape shot that survives a crop.

- Every stop where they stayed gets a photo. If the day has only scenery, use a day before or after at the same stop and show its real date in `photoDate`.
- The people rule follows the date. A family that grew during the year needs fewer faces before the birth.
- Connections and pass-through cities need no photo.
- Go easy on Google Photos search, which throttles. Album pages keep working.

**Gate.** Send the user one message: the route as a table, the pick for each stop with a runner-up where it was close, anything unconfirmed, and a request to download the picks. Wait for a yes.

After the yes, open each photo, press `Shift+D`, and wait about 5 seconds. Files land in the browser's download folder. An iPhone Live Photo arrives as a zip holding a `.jpg` and a `.mov`. Unzip the `.jpg` into an empty folder and delete the zip. Move only those files, then shrink them:

```sh
mkdir -p assets/photos/original/2027 assets/photos/2027
mv ~/Downloads/<file>.jpg assets/photos/original/2027/paris.jpg
ffmpeg -v error -i assets/photos/original/2027/paris.jpg -vf "scale='min(1400,iw)':'min(1400,ih)':force_original_aspect_ratio=decrease" -q:v 2 assets/photos/2027/paris.jpg
```

## 3. Build the video

1. Write `trips/<name>.js`, copying the shape of `trips/example.js`. Use `photo: '2027/paris'` for the photo above. Count `EXPECT` from the evidence table by hand, so `check.mjs` can catch a missing leg.
   A leg goes `by` plane, car, train or ship. Planes fly arcs and count toward flights and miles. Cars follow OSRM roads and count as road miles. Trains and ships follow a line traced by hand and count toward neither.
2. Add new places to `places.js`, with airport coordinates for flights and the city center for drives.
3. Add new drives to `assets/geo/drives.json` and run `python3 $S/routes.py`. It routes them on OpenStreetMap through the public OSRM server and keeps routes it already has. Start drives at a city center, never at a street address.
   For a train or a cruise, add a `[lon, lat]` list under `rail` in the same file, about one point per 100 miles. Keep a sea route offshore, and add points through straits and narrows so the line stays on water.
4. For a region the video zooms into, add a box to `assets/geo/patches.json` and run `python3 $S/maps.py`. It downloads the NASA tile it needs, about 60 MB. Without a box the globe is blurry up close.
5. Run `node $S/check.mjs <name>`.
6. Check every photo before the full render. `node $S/render.mjs <name> --stills 1` writes `out/timeline.json`, where each stop's photo shows from `t1` to `t2`. Run `$S/sheet.sh <name> <middle of each hold, comma separated>` and open `out/sheet.jpg`. Set `crop: [centerX, centerY, zoom]` until faces are large and nobody is cut off.
7. Send `out/sheet.jpg` in the chat, so the user sees each photo as it will appear, and wait for a yes. Do this again after any photo swap. A description of a photo is not enough.
8. Run `$S/build.sh <name>`. A 77 second video takes about a minute and a half. It stops on a bad route, a camera jump, or black or frozen frames.
9. Open `out/contact-<name>.jpg` and check the places, dates, photos and closing totals against the evidence table.

The opening shows `SUBTITLE` above `TITLE`, and the closing card shows OUR plus `TITLE`.

## 4. Record and hand over

1. Write the record where `NOTES.md` says: the route with evidence per leg, the photo picks with runners-up, what was left out and why, and what is unconfirmed.
2. Commit the recap folder if it is a git repo. Photos, maps and videos stay out of git.
3. Reply with the video path, the totals and anything unconfirmed. Send `out/trip-<name>-phone.mp4` if the agent can send files.
4. Say which file to use:

| File in `out/` | Music | Size | Use it for |
|---|---|---|---|
| `trip-<name>-music-phone.mp4` | Yes | Under 28 MB | Sending to friends from a phone |
| `trip-<name>-music.mp4` | Yes | Largest | Google Photos or Drive links, a TV, keeping |
| `trip-<name>-phone.mp4` | No | Under 28 MB | Posting to Instagram or TikTok with a song from the app |
| `trip-<name>.mp4` | No | Largest | The master. Editing, or adding a different song |

   Each file uses the closing card as its thumbnail. `cover-<name>.jpg` is the same picture, for apps that ask for a cover when posting.
   `build.sh` makes the two without music. `share.sh` with a song adds the two with music.
   Messaging apps often recompress a video sent the normal way. Sending it as a file or document, where the app allows it, usually keeps the original.
5. For full quality, suggest uploading the full file to Google Photos and sending a link. Say that anyone with the link can watch it. Uploading and sharing are the user's to do.

**Music.** The video has a silent audio track. When the user gives a song file, run `$S/share.sh <name> <song file> [start in seconds]`. It writes `trip-<name>-music.mp4` and its phone copy, fades the song out over the closing card, and keeps the silent versions. No new render is needed.
Use a file the user supplies, and do not download songs from video sites. For a public post, suggest the silent version with the song added from the app's own music library, because a built-in copyrighted song can be muted or flagged.

Maps are NASA Blue Marble, borders are Natural Earth, and roads come from OpenStreetMap through OSRM.

# travel-year-recap

Turn a year of travel into a vertical globe video by talking to Claude Code.
Planes fly arcs, drives follow real roads, your photos pop up at each stop, and a closing card shows your miles, flights and countries.

![The sample trip: San Francisco to New York, a drive to Boston, and home](docs/example.gif)

## Quick start

Paste this into Claude Code:

```text
Install the skill from https://github.com/jarvisrchen/travel-year-recap into ~/.claude/skills/travel-year-recap.
Then read its SKILL.md and make my 2025 travel recap.
Find my trips in my calendar, email and Google Photos if you can reach them. If you can't, ask me for a list of trips and a folder of photos.
Show me the route and photos before you render the video.
```

Change the year to the one you want. Claude does the rest and stops when it needs you.

## What Claude asks, and what to say

| Claude asks | You can say |
|---|---|
| To install a missing tool | "Yes, install it for me" |
| Where to keep your recap | "Put it in ~/travel-recap" |
| Where home is and who should be in the photos | "Seattle. Me, my partner and our two kids" |
| Whether a solo or work trip counts | "Yes, count it" or "Leave it out" |
| Whether the route is right | "Yes" or "We drove home on Jan 15, add that" |
| Whether the photos are right | "Yes" or "Swap Tokyo for one with all of us" |
| Whether to render the video | "Yes, render it" |

## If Claude can't reach your accounts

You don't need to connect anything. Give Claude your trips and photos yourself:

```text
Make my 2025 travel recap. Don't use my email, calendar or browser.
My photos are in ~/Pictures/2025-trips.
Jan 4   Seattle to Tokyo    flight
Jan 9   Tokyo to Kyoto      train
Jan 12  Kyoto to Tokyo      train
Jan 14  Tokyo to Seattle    flight
```

| If you have | Say |
|---|---|
| Booking PDFs or screenshots | "My bookings are in ~/Downloads/trips. Build the route from those" |
| Photos in any app | Save them to one folder, then "My photos are in ~/Pictures/2025-trips. Pick one per stop" |
| Favorites already chosen | Name each after its stop, such as `tokyo.jpg`, then "Use the photo named after each stop" |
| No photos | "Skip the photos" |
| Google Photos, but no browser tool | "Help me set up Claude in Chrome" or save the photos to a folder |

## Change the video

| To | Say |
|---|---|
| Swap a photo | "Use ~/Pictures/ramen.jpg for Tokyo" |
| Fix a crop | "Zoom in on our faces in Kyoto" |
| Add a trip | "Add the drive to Portland on May 26 and back on May 27" |
| Add music | "Add ~/Music/song.mp3, starting 30 seconds in" |
| Make another year | "Now do 2024" |

## Share the video

Say "Which file should I send?" or use this table.

| File in `out/` | Music | Use it for |
|---|---|---|
| `trip-<name>-music-phone.mp4` | Yes | Sending to friends from a phone. Under 28 MB |
| `trip-<name>-music.mp4` | Yes | A Google Photos or Drive link, a TV, keeping |
| `trip-<name>-phone.mp4` | No | Instagram or TikTok, with a song added in the app. Under 28 MB |
| `trip-<name>.mp4` | No | The master, for editing or trying another song |

Messaging apps often shrink videos again. Sending the phone copy as a file or document, where the app allows it, usually keeps it intact.

## What you need

- A Mac or Linux computer with Google Chrome
- Claude Code, or another agent that can run commands, such as Codex or Gemini CLI
- Node, ffmpeg with libx265, Python 3 with Pillow, curl and rsync. Claude checks for these and tells you what is missing

## Privacy

- The video renders on your computer, and your photos and videos are saved in your recap folder.
- Your agent's AI provider sees the emails, calendar events and photos it reads for you.
- Drives send their start and end points to a public routing server. Use city centers and never your street address.

<details>
<summary>Do it by hand, or use another agent</summary>

Clone the skill into your agent's skills folder. Claude Code reads `~/.claude/skills/`, Codex reads `~/.agents/skills/`, and Gemini CLI reads `~/.gemini/skills/`.

```sh
git clone https://github.com/jarvisrchen/travel-year-recap ~/.claude/skills/travel-year-recap
S=~/.claude/skills/travel-year-recap/scripts
$S/setup.sh ~/travel-recap
cd ~/travel-recap
$S/build.sh example                    # out/trip-example.mp4 and its phone copy
$S/share.sh example ~/song.mp3 30      # adds music, starting 30 seconds into the song
```

| To change | Edit in your recap folder |
|---|---|
| Stops, dates, order, photo or crop | `trips/<name>.js`, copied from `trips/example.js` |
| A city's name, flag or position | `places.js` |
| A drive, train or cruise line | `assets/geo/drives.json`, then run `python3 $S/routes.py` |
| A photo | The file in `assets/photos/` |

Run `$S/build.sh <name>` after any change.

</details>

## Credits

Maps are NASA Blue Marble, borders are Natural Earth, and roads come from OpenStreetMap through the OSRM demo server.
The sample photos are CC0 from Wikimedia Commons: [Manhattan](https://commons.wikimedia.org/wiki/File:Panorama_of_Brooklyn_bridge_and_Manhattan.jpg) by Luca Bravo, [Boston](https://commons.wikimedia.org/wiki/File:Skyline_from_South_End_-_Boston,_MA_-_DSC06902.jpg) by Daderot, and the [Golden Gate Bridge](https://commons.wikimedia.org/wiki/File:Long_Exposure_of_Golden_Gate_Bridge.jpg) by Ian Simmonds.

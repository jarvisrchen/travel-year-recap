# travel-year-recap

An agent skill that turns a year of travel into a vertical globe video: planes on arcs, drives on real roads, trains and cruise ships on traced lines, a photo at each stop, and a closing card with miles, flights and countries.
The agent finds the trips in your calendar, email and Google Photos, or you give it a list of trips and a folder of photos.
You approve the route and photo picks, then it renders the video on your computer.

![The sample trip: San Francisco to New York, a drive to Boston, and home](docs/example.gif)

## Quick start

Paste this into Claude Code:

```text
Install the skill from https://github.com/jarvisrchen/travel-year-recap into ~/.claude/skills/travel-year-recap.
Then read its SKILL.md and make my 2025 travel recap.
Find my trips in my calendar, email and Google Photos if you can reach them. If you can't, ask me for a list of trips and a folder of photos.
Show me the route and photos before you render the video.
```

Change the year to the one you want. Claude tells you if a tool is missing, and asks before it uses your photos.

## Install by hand

Clone it into your agent's skills folder:

```sh
git clone https://github.com/jarvisrchen/travel-year-recap ~/.claude/skills/travel-year-recap   # Claude Code
```

Codex reads `~/.agents/skills/`, and Gemini CLI reads `~/.gemini/skills/`.
Then ask your agent to "make my 2025 travel recap". The first run calls `scripts/setup.sh` to make your recap folder.

## Needs

- macOS or Linux, with Google Chrome
- Node, ffmpeg with libx265, Python 3 with Pillow, curl and rsync

Calendar, email and browser access are optional. See the next section.

The video renders on your computer, and your photos and videos are saved in your recap folder.
Your agent's AI provider sees the emails, calendar events and photos it reads for you.
Drives send their start and end points to a public routing server, so use city centers and never your street address.

## Ways to give it your trips and photos

Mix these however you like. Only the first row of each table needs anything connected.

| Trips | What you do |
|---|---|
| Automatic | Connect your calendar and email to your agent. It finds the flights and drives |
| Type a list | Paste something like `Mar 4 Seattle to Tokyo, flight` and `Mar 9 Tokyo to Kyoto, train`, one per line |
| Share files | Give it booking PDFs, screenshots or a calendar export |

| Photos | What you do |
|---|---|
| Automatic | Use a browser tool such as Claude in Chrome, signed in to Google Photos. It suggests a photo for each stop |
| Your own folder | Put photos from any app or phone in one folder and tell the agent where it is. It suggests picks from there |
| Pick them yourself | Name each photo after its stop, such as `tokyo.jpg`. One per stop is enough |
| None | Skip photos. You still get the globe, routes and totals |

Without any connections, start with this:

```text
Make my 2025 travel recap. Don't use my email, calendar or browser.
My photos are in ~/Pictures/2025-trips.
Jan 4   Seattle to Tokyo    flight
Jan 9   Tokyo to Kyoto      train
Jan 12  Kyoto to Tokyo      train
Jan 14  Tokyo to Seattle    flight
```

## Change something

Ask in plain words, such as "swap the Tokyo photo for this one", "zoom in on our faces in Kyoto" or "add the drive home on Jan 15".
To edit by hand, these files are in your recap folder:

| To change | Edit |
|---|---|
| Stops, dates, order, photo or crop | `trips/<name>.js` |
| A city's name, flag or position | `places.js` |
| A drive, train or cruise line | `assets/geo/drives.json`, then run `scripts/routes.py` |
| A photo | Replace the file in `assets/photos/` |

Then run `scripts/build.sh <name>` again.

## Which file to use

| File in `out/` | Music | Size | Use it for |
|---|---|---|---|
| `trip-<name>-music-phone.mp4` | Yes | Under 28 MB | Sending to friends from a phone |
| `trip-<name>-music.mp4` | Yes | Largest | Google Photos or Drive links, a TV, keeping |
| `trip-<name>-phone.mp4` | No | Under 28 MB | Posting to Instagram or TikTok with a song from the app |
| `trip-<name>.mp4` | No | Largest | The master. Editing, or adding a different song |

All four have the same picture size and smoothness. The phone copies are compressed harder (HEVC), so fine map texture is a little softer.
Messaging apps often shrink videos again. Sending the phone copy as a file or document, where the app allows it, usually keeps it intact.

```sh
scripts/build.sh 2025                  # the two files without music
scripts/share.sh 2025 ~/song.mp3 30    # the two with music, starting 30 seconds into the song
```

Run both inside your recap folder.

## Without an agent

```sh
scripts/setup.sh ~/travel-recap
cd ~/travel-recap
~/.claude/skills/travel-year-recap/scripts/build.sh example   # out/trip-example.mp4
```

Edit `places.js` and copy `trips/example.js` to describe your own trips. The comments in it explain each setting.

## Credits

Maps are NASA Blue Marble, borders are Natural Earth, and roads come from OpenStreetMap through the OSRM demo server.

# travel-year-recap

An agent skill that turns a year of travel into a vertical globe video: planes on arcs, drives on real roads, trains and cruise ships on traced lines, a photo at each stop, and a closing card with miles, flights and countries.
The agent finds the trips in your calendar, email and Google Photos, asks you to approve the route and photo picks, then renders the video on your computer.

## Install

Clone it into your agent's skills folder:

```sh
git clone https://github.com/jarvisrchen/travel-year-recap ~/.claude/skills/travel-year-recap   # Claude Code
```

Codex reads `~/.agents/skills/`, and Gemini CLI reads `~/.gemini/skills/`.
Then ask your agent to "make my 2025 travel recap". The first run calls `scripts/setup.sh` to make your recap folder.

## Needs

- macOS or Linux, with Google Chrome
- Node, ffmpeg with libx265, Python 3 with Pillow, curl and rsync
- An agent that can read your calendar and email, and a browser tool signed in to Google Photos, for finding trips and photos

Everything renders locally. Your photos and trip data stay in your recap folder.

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

Edit `places.js` and copy `trips/example.js` to describe your own trips.

## Credits

Maps are NASA Blue Marble, borders are Natural Earth, and roads come from OpenStreetMap through the OSRM demo server.

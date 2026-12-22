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

## Without an agent

```sh
scripts/setup.sh ~/travel-recap
cd ~/travel-recap
~/.claude/skills/travel-year-recap/scripts/build.sh example   # out/trip-example.mp4
```

Edit `places.js` and copy `trips/example.js` to describe your own trips.

## Credits

Maps are NASA Blue Marble, borders are Natural Earth, and roads come from OpenStreetMap through the OSRM demo server.

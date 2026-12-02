# Train Control

A live NYC subway game for a young subway expert. Every train in the system, moving on a map, right now.

**Play:** https://bgoatnote.github.io/train-control/

## What's in it

- **Live map**: every subway line, with every train as a moving dot. Tap a train for its destination, next stop, minutes away, and track. Tap "Follow this train" to ride along. Tap a line button to show only that line. Gold dots mark lines with a service change right now.
- **Lines**: one line as a two-track strip (uptown and downtown) with live trains moving along it, transfers at each station, and the next arrivals at any station.
- **Quiz**: "Who stops here?", "What's next?", "Mystery line" and "End of the line", with points and a best streak.
- **Drive**: call out every stop on a line in order, with spoken announcements.

## How it works

- `index.html`: the whole game (no build step, no libraries).
- `live.js`: reads the MTA's live GTFS-realtime subway feeds directly in the browser (they need no API key and allow browser access). Updates every 30 seconds while the map or line view is open.
- `data.json`: stations, routes and the timetable, built from the MTA's static schedule by `tools/build_data.py`. If a live feed is unreachable, those trains fall back to their timetable positions.
- `.github/workflows/refresh-timetable.yml`: rebuilds `data.json` every Monday so the routes stay current.

Data: Metropolitan Transportation Authority, used under the MTA's developer terms. This app is not made or endorsed by the MTA.

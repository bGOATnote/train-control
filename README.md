# Rory’s Metro

A live NYC subway game for a young subway expert. Every train in the system, moving on a map, right now.

**Play:** https://bgoatnote.github.io/train-control/

## What's in it

- **Live map**: every subway line, with every train as a moving dot. Tap a train for its destination, next stop, minutes away, and track. Tap "Follow this train" to ride along. Tap a line button to show only that line. Gold dots mark lines with a service change right now.
- **Lines**: one line as a two-track strip (uptown and downtown) with live trains moving along it, transfers at each station, and the next arrivals at any station.
- **Games**: three levels (Easy, age 7; Medium, age 8; Expert, age 9+), played in rounds of 10.
  - Subway games: Who stops here?, What's next?, Mystery line, End of the line.
  - Learning games built on his subway knowledge: Train clock (time to 5 minutes, a.m./p.m., elapsed time from real arrival and ride times; 2.MD.C.7, 3.MD.A.1), Which way? (compass rose and cardinal and intermediate directions on a real route map), Uptown numbers (comparing 2- and 3-digit numbers; 2.NBT.A.4), Count the stops, and Train graph (bar graphs of trains running right now; 2.MD.D.10, 3.MD.B.3).
  - Stars for first tries, ranks from Rider to Rail Control Chief, gentle retries, every question can be read aloud.
- **Challenge**: two players pass one phone and take turns (a grown-up gets Expert questions, or pick a cousin's saved player). A point for every first-try answer.
- **Spotter missions**: the live map asks for a real train ("find an N train going to Coney Island-Stillwell Av"). Tapping the right one earns 2 stars; a wrong one gets "keep looking".
- **Ride missions**: each round ends with a real-world task for the next subway ride.
- **Study map**: the Map tab's "Study map" mode shows every station to scale on the five boroughs, with names. Search a station to see its weekday daytime trains and the next stop each way; tap a line for its full stop list. After any question, "See it on the map" shows the answer there.
- **Drive**: call out every stop on a line in order, with spoken announcements. Finishing a line wins its foil collector card.
- **Birthday surprise**: through December 2026 the game opens with a gold 7 on a golden eagle crest for Rory's 7th birthday, and a Skate Party Award card ("Happy 7th, Rory!", +7 stars) for each player who opens the gift. The crest at the top left replays it.
- **Train race** (Games): finds two real trains heading the same way to the same station in the next few minutes. He guesses which gets there first, then watches both move toward the finish line, using the live feed. A right guess earns 2 stars. The result says how many stops each train made.
- **Cab ride** (Games, or "Ride in the cab" on any train): the view out the front window of a real train, with the platform sliding in at each stop, spoken announcements, an original door chime, the next stops and transfers.
- **Build a line** (Games): tap stations on the real map to draw a new line, name it (one or two letters or numbers) and pick its color. It shows stops, miles, boroughs and the lines it connects with. Up to 6 saved lines per player, kept in save codes.
- **Dispatcher** (Games, age 9+): run 8 real stations of a line. Send 10 trains and keep them spread out; tap a train to hold it. Passengers pile up when gaps are long and trains bunch when they are short. No timer; 1 to 3 stars for even spacing.
- **Scooter Party** (Games): a side-view warehouse skate park in Canton, Baltimore, modeled on an indoor park there: plywood ramps, a foam pit, a vert ramp and pyramid moguls in the back, paintball-spattered ceiling, DJ booth, string lights and a "Rory's Scooter Party" banner. The rider is 7, in a helmet and pads. It takes skill: tap POP right at the top of the jump (perfect, good, too early or no pop changes the air), then tap tricks while in the air and finish them before landing. Tricks unlock in order (Bar spin, No-footer, Can-can, Tailwhip, Superman, 360, Backflip): 3 clean landings in the foam pit learn a trick (+1 star), landing it on the ramp masters it (+1 star) and unlocks the next one. The medium jump opens after 2 mastered tricks, the big jump after 4. On the ramp, no pop means coming up short, and an unfinished trick is a bail: no points that run. A party is 10 ramp runs; 1,000 / 3,000 / 6,000 points earn 1 to 3 stars and the Skate Party Award, and under 1,000 earns nothing. Space bar pops and number keys do tricks on a keyboard.
- **Players**: each nephew picks his name and favorite line and gets his own stars, cards, level and skill history. *My progress* (on the Games screen) shows days played, rounds, best round, first-try accuracy per game and the line cards collected.
- **Saving**: progress saves on the device automatically. A save code (Grown-ups corner) moves a player to another phone or iPad. On iPhone/iPad, use the Home Screen app so Safari doesn't clear the data.
- **Grown-ups corner**: a "This week" report (days played, rounds, first-try accuracy, what he does well, one skill to practice together with a specific tip), read-aloud, sound, calm mode, an optional break suggestion after a set number of rounds, and what each game practices.

Design follows the American Academy of Pediatrics' guidance on child-centered digital design: no ads, accounts, purchases or data collection, no countdown timers or "come back" prompts, and rounds that end at a natural stopping point.

## Checks and release

Every push runs `tests/run.js` in GitHub Actions (live-feed decoding, all 270 game questions, players and backups, the birthday surprise, race, cab ride, line builder, dispatcher and scooter party, WCAG 2.2 AA accessibility, and a privacy check that the page talks only to itself and the MTA). The site deploys only when every check passes. See `docs/RELEASE.md` for the checklist and `CLAUDE.md` for the project rules.

## How it works

- `index.html` and `app.js`: the game (no build step, no libraries). Fonts are self-hosted in `fonts/` (Atkinson Hyperlegible Next for reading, Exo 2 for the wordmark; SIL Open Font License).
- `live.js`: reads the MTA's live GTFS-realtime subway feeds directly in the browser (they need no API key and allow browser access). Updates every 30 seconds while the map or line view is open.
- `data.json`: stations, routes and the timetable, built from the MTA's static schedule by `tools/build_data.py`. If a live feed is unreachable, those trains fall back to their timetable positions.
- `.github/workflows/refresh-timetable.yml`: rebuilds `data.json` every Monday so the routes stay current.

Data: Metropolitan Transportation Authority, used under the MTA's developer terms. This app is not made or endorsed by the MTA.

## Where the facts come from
- Trains and routes: the MTA's static GTFS timetable (via the npm package `mta-gtfs-static`, a daily copy) and the live GTFS-realtime feeds.
- Which trains stop at each station on weekdays in the daytime, and each station's borough: the MTA Subway Stations dataset on data.ny.gov (`39hk-dx4f`). The weekly refresh downloads it; `tools/mta_stations_snapshot.txt` is the copy used for local builds and for `tools/audit_stations.py`.
- Land and water: NYC Department of City Planning borough boundaries (clipped to the shoreline), simplified into `land.json`.
- The Drive screen's train is a 3D model rendered in Blender (`tools/blender_train.py`).
- Rory’s Metro is a free family game. It is not made, licensed or endorsed by the MTA. The MTA treats its route symbols as trademarks that need a license (no fee for free apps).

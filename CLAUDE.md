# Rory’s Metro

Live NYC subway game for a 7-year-old subway expert and his cousins. Static site on GitHub Pages; no server, no build step.

## Files
- `index.html`: markup and CSS. `app.js`: the game. `live.js`: MTA GTFS-realtime decoder. `data.json`: built from the MTA timetable by `tools/build_data.py` (refreshed weekly by `.github/workflows/refresh-timetable.yml`).
- `tests/run.js`: release checks. `tests/fixtures/`: recorded MTA feeds the checks use.

## Before any push
- Serve the repo root on port 8767 and run `node tests/run.js`. It must print `ALL CHECKS PASSED`.
- CI runs the same checks; the site deploys only if they pass. Never deploy around a failing check.
- For any visual change, also look at screenshots at 390px and desktop width, and at a small phone (320x568) and a phone on its side (844x390). Short landscape screens use the side rail layout (`@media (max-height:500px) and (orientation:landscape)`).
- Anything that looks like a card or option must respond to a tap. Full-screen games (birthday, cab ride, Scooter Party) call `syncInert()` so the app behind them is inert.

## Privacy and security (do not relax)
- The page may contact only its own site and `api-endpoint.mta.info`. No CDNs, Google Fonts, analytics, ads, trackers or accounts.
- Keep the Content-Security-Policy meta tag; `script-src 'self'` means no inline scripts or inline event handlers.
- Text from data files, the MTA feed or save codes goes through `esc()` before it reaches `innerHTML`.
- Save codes are untrusted input: decode with `decCode()` and clean with `cleanProg()`. `cleanProg()` keeps only known keys; add new progress fields to `DEFP()` and clean them there.
- `app.js` runs inside a block, so game state is not global. `window.TC_TEST` exists only when `navigator.webdriver` is true (the release checks); never expose state otherwise.
- Fonts are self-hosted in `fonts/` (SIL OFL); keep the license files.

## Facts (a subway expert will notice)
- Questions describe daytime service. A choice that is true at another time (nights, weekends, rush hours) must never be offered as a wrong answer; `anyNext`, `anyDest` and the `ever` sets in `bWhich` enforce this. `checkFacts` in tests/run.js generates 1,260 questions and fails on any such choice.
- Daytime routes and boroughs per station come from the MTA Subway Stations dataset (data.ny.gov 39hk-dx4f). After changing data.json or tools/build_data.py, run `python3 tools/audit_stations.py`; it must report all stations matching.
- Map labels and land shapes are checked against land.json (NYC DCP borough boundaries). Check new label positions the same way.

## MTA branding
- The MTA says its logo, subway map and route symbols are its trademarks and need a license, even for free apps (no fee for free apps). Do not add the MTA logo, the official map or MTA artwork. The route bullets are already used; a license request is pending.
- Keep the line "not made, licensed or endorsed by the MTA". Never say or imply the data is accurate or timely; show "may be late" when the feed is over a minute behind.

## Kid design rules
- Reading text uses TCSans (Atkinson Hyperlegible Next). TCDisplay (Exo 2 italic) is only for the wordmark and big result titles.
- WCAG 2.2 AA must pass (contrast, tap targets of 24px or more; aim for 44px).
- No timers, countdowns, "come back" nags, purchases or punishing streaks. Rounds are 10 questions. Wrong answers get a gentle retry.
- No cartoon faces; the look follows toys for ages 7 to 9 (chrome crest, collector cards).
- The birthday surprise (gold 7, golden eagle crest) opens on launch until `BDAY_END` in app.js; after that only the Skate Party Award card replays it. The award (Happy 7th) comes from the birthday gift or from a Scooter Party with at least 1 star, once per player.
- The dispatcher is a simulation with no timer or time limit; keep it that way.
- Scooter Party is modeled on an indoor warehouse skate park in Baltimore. Do not use that business's name or logo. It must take skill: timed pop, tricks tapped in the air, 3 clean foam-pit landings to learn a trick, a ramp landing to master it and unlock the next. A failed run scores nothing (no deductions); a party under 1,000 points earns no stars or award.
- Every question must be answerable with exactly the options shown and must be readable aloud.

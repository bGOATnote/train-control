# Train Control

Live NYC subway game for a 7-year-old subway expert and his cousins. Static site on GitHub Pages; no server, no build step.

## Files
- `index.html`: markup and CSS. `app.js`: the game. `live.js`: MTA GTFS-realtime decoder. `data.json`: built from the MTA timetable by `tools/build_data.py` (refreshed weekly by `.github/workflows/refresh-timetable.yml`).
- `tests/run.js`: release checks. `tests/fixtures/`: recorded MTA feeds the checks use.

## Before any push
- Serve the repo root on port 8767 and run `node tests/run.js`. It must print `ALL CHECKS PASSED`.
- CI runs the same checks; the site deploys only if they pass. Never deploy around a failing check.
- For any visual change, also look at screenshots at 390px and desktop width.

## Privacy and security (do not relax)
- The page may contact only its own site and `api-endpoint.mta.info`. No CDNs, Google Fonts, analytics, ads, trackers or accounts.
- Keep the Content-Security-Policy meta tag; `script-src 'self'` means no inline scripts or inline event handlers.
- Text from data files, the MTA feed or save codes goes through `esc()` before it reaches `innerHTML`.
- Save codes are untrusted input: decode with `decCode()` and clean with `cleanProg()`. `cleanProg()` keeps only known keys; add new progress fields to `DEFP()` and clean them there.
- `app.js` runs inside a block, so game state is not global. `window.TC_TEST` exists only when `navigator.webdriver` is true (the release checks); never expose state otherwise.
- Fonts are self-hosted in `fonts/` (SIL OFL); keep the license files.

## Kid design rules
- Reading text uses TCSans (Atkinson Hyperlegible Next). TCDisplay (Exo 2 italic) is only for the wordmark and big result titles.
- WCAG 2.2 AA must pass (contrast, tap targets of 24px or more; aim for 44px).
- No timers, countdowns, "come back" nags, purchases or punishing streaks. Rounds are 10 questions. Wrong answers get a gentle retry.
- No cartoon faces; the look follows toys for ages 7 to 9 (chrome crest, collector cards).
- Every question must be answerable with exactly the options shown and must be readable aloud.

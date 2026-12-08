# Release checklist

## Automated (every push, in CI)
- [ ] Live feed decodes; header shows "Live"; service changes appear; lines with a dead feed fall back to the timetable
- [ ] All 9 games at all 3 levels: 270 questions, each answerable, each with a correct answer shown
- [ ] Driving a line to the end awards its card
- [ ] Players stay separate; progress survives a reload; a backup restores on a fresh device; bad codes are rejected
- [ ] WCAG 2.2 AA (axe-core) on every screen
- [ ] First visit asks for a name and favorite line; spotter missions reward finding the right live train; challenge turns alternate and only count the player's own answers
- [ ] Rounds end with a ride mission; 9+ first tries offers harder questions; the optional break suggestion appears; the weekly report fills in; save codes keep the weekly log and drop unexpected data
- [ ] Fact checks: 1,260 generated questions; no wrong choice is true at another time of day; uptown questions use Manhattan stations only; "who stops here" answers match the MTA station list; all five boroughs drawn
- [ ] Study map: station search, station and line sheets, "See it on the map" from a question and back
- [ ] Birthday surprise shows on launch; the gift gives the Skate Party Award (Happy 7th) and 7 stars once; the crest replays it
- [ ] Train race: both trains head the same way to the finish; the result comes from the feed; a right guess gives 2 stars
- [ ] Cab ride: next stop matches the feed; arriving switches to "Now at"; leaving closes it
- [ ] Line builder: tapped stations, name and color are saved and kept in save codes; bad line data is cleaned
- [ ] Dispatcher: hold toggles; 10 trains delivered; 1 to 3 stars
- [ ] Scooter party: pop timing (perfect, early, none), unfinished trick fails, 3 foam-pit reps learn, ramp landing masters and unlocks the next trick, locked jump sizes, a party under 1,000 points gets no stars
- [ ] Red team: phone on its side (birthday buttons reachable, Lines shows stations, Scooter Party park beside controls), app inert under full-screen games, small-phone builder leaves the map and controls usable, My progress rows start their game, save codes cap stars
- [ ] By hand after data changes: `python3 tools/audit_stations.py` reports every station matching the MTA list
- [ ] Page contacts only its own site and the MTA feed; Content-Security-Policy in force; no page errors

## By a grown-up, before giving it to a new kid
- [ ] On his actual device: add to the Home Screen, open it from the icon, and check the Grown-ups corner shows a green box
- [ ] Create his player (name and favorite line) and set the level
- [ ] Play one round and one Drive line with him watching; note anything he gets stuck on or can't read
- [ ] Play one Challenge round against him and try one spotter mission on the map
- [ ] Optional: in the Grown-ups corner, set "Suggest a break after" (off by default)
- [ ] Tap Back up and send it to yourself; keep that message
- [ ] Turn on "Read questions out loud" if he is still an early reader

// Rory’s Metro release checks. Every check must pass before the site deploys.
// Usage: serve the repo root on BASE (default http://localhost:8767), then `node run.js`.
// Uses recorded MTA feeds in ./fixtures so results don't depend on the live feed.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE = process.env.BASE || 'http://localhost:8767';
const FIX = f => fs.readFileSync(path.join(__dirname, 'fixtures', f));
const FEED_A = FIX('a_division.nyct.gtfsrt'), FEED_ACE = FIX('b_division.nyct.gtfsrt'), ALERTS = FIX('alerts.pb');
const FEED_TIME = new Date(1637960200 * 1000); // time the recorded feeds were captured
const AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');

const failures = [];
const fail = (check, msg) => { failures.push(`${check}: ${msg}`); console.log(`  FAIL ${msg}`); };
const ok = msg => console.log(`  ok   ${msg}`);

// The birthday surprise opens on launch; most checks close it first, as a child would.
const dismissBday = async p => { if (await p.isVisible('#bday')) await p.click('#bdX'); };
async function newPage(browser, opts = {}) {
  const keepBday = opts.keepBday; delete opts.keepBday;
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, permissions: ['clipboard-read', 'clipboard-write'], ...opts });
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', e => page.errors.push(e.message));
  page.on('console', m => { if (/Content Security Policy|Refused to/.test(m.text())) page.errors.push('CSP: ' + m.text()); });
  await page.route('https://api-endpoint.mta.info/**', r => {
    const u = r.request().url(), h = { 'access-control-allow-origin': '*', 'content-type': 'application/octet-stream' };
    if (u.endsWith('nyct%2Fgtfs')) return r.fulfill({ status: 200, headers: h, body: FEED_A });
    if (u.endsWith('nyct%2Fgtfs-ace')) return r.fulfill({ status: 200, headers: h, body: FEED_ACE });
    if (u.endsWith('subway-alerts')) return r.fulfill({ status: 200, headers: h, body: ALERTS });
    return r.fulfill({ status: 503, headers: h, body: '' }); // other feeds "down": game must fall back to the timetable
  });
  await page.clock.install({ time: FEED_TIME });
  await page.clock.resume();
  await page.goto(BASE + '/index.html');
  await page.waitForTimeout(2000);
  if (!keepBday) await dismissBday(page);
  return page;
}

async function checkLive(browser) {
  console.log('Live feed and map');
  const p = await newPage(browser);
  const count = await p.textContent('#count');
  /^Live · \d{3} trains$/.test(count) ? ok(`header shows "${count}"`) : fail('live', `header shows "${count}"`);
  await p.click('nav button[data-v=linev]');
  await p.click('#lineChips .ch[data-r="A"]', { force: true });
  await p.waitForTimeout(800);
  (await p.$('#alb')) ? ok('service change shown for the A') : fail('live', 'no service change pill for the A');
  const trains = (await p.$$('#trains .tn')).length;
  trains > 5 ? ok(`${trains} A trains on the line strip`) : fail('live', `only ${trains} A trains drawn`);
  await p.click('#lineChips .ch[data-r="Q"]', { force: true });
  await p.waitForTimeout(500);
  /timetable/.test(await p.textContent('#lvCount')) ? ok('Q falls back to the timetable when its feed is down') : fail('live', 'Q did not fall back');
  p.errors.length ? fail('live', p.errors.join(' | ')) : ok('no page errors');
  await p.context().close();
}

async function checkGames(browser) {
  console.log('Every game at every level (270 questions)');
  const p = await newPage(browser);
  await p.click('nav button[data-v=quizv]');
  const games = ['who', 'next', 'which', 'end', 'clock', 'compass', 'count', 'north', 'graph'];
  let bad = 0;
  for (const L of [1, 2, 3]) {
    await p.click(`#qz .lvl button[data-l="${L}"]`);
    for (const g of games) {
      await p.click(`#qz .gt[data-g="${g}"]`);
      for (let q = 0; q < 10; q++) {
        const text = await p.textContent('.qt');
        if (await p.$('#chk')) { await p.click('#pks .pk'); await p.click('#chk'); }
        else for (let k = 0; k < 9; k++) {
          const opts = await p.$$('#qz .op:not([disabled])');
          if (!opts.length) break;
          await opts[Math.floor(Math.random() * opts.length)].click();
          if (!(await p.isHidden('#nextRow'))) break;
        }
        if (await p.isHidden('#nextRow')) { bad++; fail('games', `${g} level ${L} could not be finished: ${text}`); }
        if (!(await p.$$('#qz .op.ok, #pks .pk.ok, #pks .pk.miss')).length) { bad++; fail('games', `${g} level ${L} shows no correct answer: ${text}`); }
        await p.click('#nextQ');
      }
      await p.click('#pickG');
    }
  }
  if (!bad) ok('all 270 questions answerable, each with a correct answer');
  await p.click('nav button[data-v=drivev]');
  await p.click('#lg button[data-r=GS]');
  await p.click('.dirs .op');
  for (let k = 0; k < 3; k++) { const o = await p.$$('.opts .op:not([disabled])'); if (!o.length) break; await o[0].click(); await p.waitForTimeout(250); if (await p.$('.car.go')) break; }
  await p.waitForTimeout(2300);
  (await p.$('.tcard')) ? ok('driving a line to the end awards its card') : fail('games', 'no card after finishing a line');
  p.errors.length ? fail('games', p.errors.join(' | ')) : ok('no page errors');
  await p.context().close();
}

async function checkPlayersAndSaving(browser) {
  console.log('Players, progress and backups');
  const p = await newPage(browser);
  await p.click('#who'); await p.fill('#pn', 'Leo'); await p.click('#pteam button[data-r="A"]'); await p.click('#psave');
  await p.click('nav button[data-v=quizv]'); await p.click('#qz .gt[data-g="count"]');
  for (let q = 0; q < 10; q++) { for (let k = 0; k < 9; k++) { const o = await p.$$('#qz .op:not([disabled])'); if (!o.length) break; await o[0].click(); if (!(await p.isHidden('#nextRow'))) break; } await p.click('#nextQ'); }
  await p.click('#pickG');
  const leo = await p.textContent('#whoS');
  await p.click('#who'); await p.click('#padd'); await p.fill('#pn', 'Max'); await p.click('#pteam button[data-r="7"]'); await p.click('#psave');
  /Max · ★ 0/.test(await p.textContent('#whoS')) ? ok('new player starts at zero') : fail('players', 'new player did not start fresh');
  await p.click('#who'); await p.click('.pl:not(.on)');
  (await p.textContent('#whoS')) === leo ? ok('switching back keeps Leo\'s stars') : fail('players', 'Leo\'s progress changed after switching');
  await p.reload(); await p.waitForTimeout(1500); await dismissBday(p);
  (await p.isVisible('.plist')) ? ok('asks who is playing after reload') : fail('players', 'no player picker after reload');
  await p.click('.pl.on');
  await p.click('#info'); await p.waitForTimeout(300);
  await (await p.$$('[data-copy]'))[0].click(); await p.waitForTimeout(300);
  const backup = (await p.inputValue('#codeOut')) || (await p.evaluate(() => navigator.clipboard.readText()));
  /TC1-/.test(backup) ? ok('backup message contains a save code') : fail('players', 'no save code produced');
  const q = await newPage(browser);
  await q.click('#info'); await q.fill('#codeIn', backup); await q.click('#codeGo'); await q.waitForTimeout(1500);
  (await q.textContent('#whoS')) === leo ? ok('backup restores Leo on a fresh device') : fail('players', `restore gave "${await q.textContent('#whoS')}"`);
  await q.click('#info'); await q.fill('#codeIn', 'TC1-notreal'); await q.click('#codeGo');
  /didn't work/.test(await q.textContent('#codeMsg')) ? ok('bad codes are rejected') : fail('players', 'bad code not rejected');
  [...p.errors, ...q.errors].length ? fail('players', [...p.errors, ...q.errors].join(' | ')) : ok('no page errors');
  await p.context().close(); await q.context().close();
}

async function checkFamilyFeatures(browser) {
  console.log('Welcome, spotter, challenge, ride missions and the parent report');
  const p = await newPage(browser, { bypassCSP: true });
  await p.addScriptTag({ content: AXE });
  const audit = async label => {
    const v = await p.evaluate(async () => (await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] } })).violations.map(x => `${x.id} (${x.nodes.length})`));
    v.length ? fail('a11y', `${label}: ${v.join(', ')}`) : ok(`${label}: no accessibility violations`);
  };
  const answerRight = async () => {
    const i = await p.evaluate(() => TC_TEST.RND.q.opts.findIndex(o => o.ok));
    await p.click(`#qz .op[data-i="${i}"]`);
  };
  const answerAny = async () => {
    if (await p.$('#chk')) { await p.click('#pks .pk'); await p.click('#chk'); return; }
    for (let k = 0; k < 9; k++) { const o = await p.$$('#qz .op:not([disabled])'); if (!o.length) break; await o[0].click(); if (!(await p.isHidden('#nextRow'))) break; }
  };

  // First visit: welcome asks for a name and favorite line.
  await p.waitForSelector('#pn', { timeout: 3000 }).catch(() => {});
  /Welcome aboard/.test(await p.textContent('#sheetB').catch(() => '')) ? ok('first visit asks for name and favorite line') : fail('family', 'no welcome on first visit');
  await audit('welcome');
  await p.fill('#pn', 'Leo'); await p.click('#pteam button[data-r="Q"]'); await p.click('#psave');

  // Spotter mission on the live map.
  await p.waitForSelector('#spot:not([hidden])', { timeout: 3000 }).catch(() => {});
  const mission = await p.evaluate(() => TC_TEST.SP.m);
  mission ? ok(`spotter mission: find a ${mission.rb} to ${mission.dest}`) : fail('family', 'no spotter mission on the map');
  await audit('map with spotter mission');
  const box = await p.locator('#cv').boundingBox();
  const wrong = await p.evaluate(() => { const cv = document.querySelector('#cv'), r = cv.getBoundingClientRect(); const x = TC_TEST.MAP.pts.find(q => !TC_TEST.spotOK(q[2], TC_TEST.SP.m) && document.elementFromPoint(r.x + q[0], r.y + q[1]) === cv); return x ? [x[0], x[1]] : null; });
  if (wrong) {
    await p.mouse.click(box.x + wrong[0], box.y + wrong[1]); await p.waitForTimeout(300);
    /Keep looking|new mission/.test(await p.textContent('#spot')) ? ok('wrong train gets a gentle "keep looking"') : fail('family', 'no feedback for a wrong train');
    await p.click('#sheetX');
  }
  // Pick a mission train that is not under a button or the mission card (as a child would see it).
  let right = null;
  for (let k = 0; k < 6 && !right; k++) {
    if (k) { await p.click('#spNew'); }
    await p.click('#spShow'); await p.waitForTimeout(500);
    right = await p.evaluate(() => { const cv = document.querySelector('#cv'), r = cv.getBoundingClientRect(); const x = TC_TEST.MAP.pts.find(q => TC_TEST.spotOK(q[2], TC_TEST.SP.m) && document.elementFromPoint(r.x + q[0], r.y + q[1]) === cv); return x ? [x[0], x[1]] : null; });
  }
  if (right) {
    const before = await p.evaluate(() => TC_TEST.PROG.stars);
    await p.mouse.click(box.x + right[0], box.y + right[1]); await p.waitForTimeout(400);
    const after = await p.evaluate(() => [TC_TEST.PROG.stars, TC_TEST.PROG.spot]);
    after[1] === 1 && after[0] === before + 2 ? ok('spotting the right train gives 2 stars') : fail('family', `spot result ${JSON.stringify(after)}`);
    await p.click('#sheetX');
  } else fail('family', 'mission train not on the map after "show only"');

  // A solo round answered right: ride mission plus an offer of harder questions.
  await p.click('nav button[data-v=quizv]'); await p.click('#qz .gt[data-g="count"]');
  for (let q = 0; q < 10; q++) { await answerRight(); await p.click('#nextQ'); }
  const sum = await p.textContent('#qz');
  /Ride mission/.test(sum) ? ok('round ends with a ride mission') : fail('family', 'no ride mission on the summary');
  (await p.$('#lvup')) ? ok('10 of 10 offers harder questions') : fail('family', 'no level-up offer after 10 of 10');
  await audit('round summary');
  await p.click('#pickG');

  // Challenge: pass-and-play against a grown-up.
  const n0 = await p.evaluate(() => Object.values(TC_TEST.PROG.stats).reduce((a, v) => a + v.n, 0));
  await p.click('#duelB'); await audit('challenge setup');
  await p.click('#dopp .op[data-o=""]');
  const t1 = await p.textContent('.turn');
  await answerAny(); await p.click('#nextQ');
  const t2 = await p.textContent('.turn');
  /Leo's turn/.test(t1) && /Grown-up's turn/.test(t2) && /Expert/.test(t2) ? ok('turns alternate; the grown-up gets Expert questions') : fail('family', `turns: "${t1}" then "${t2}"`);
  await audit('challenge question');
  for (let q = 1; q < 10; q++) { await answerAny(); await p.click('#nextQ'); }
  /wins!|tie!/.test(await p.textContent('#qz')) ? ok('challenge ends with a winner or a tie') : fail('family', 'no challenge result');
  const n1 = await p.evaluate(() => Object.values(TC_TEST.PROG.stats).reduce((a, v) => a + v.n, 0));
  n1 - n0 === 5 ? ok("only Leo's 5 answers count in his progress") : fail('family', `progress counted ${n1 - n0} challenge answers`);
  await p.click('#pickG');

  // Break suggestion set by a grown-up.
  await p.click('#info'); await p.waitForTimeout(300);
  await p.click('#sheetB .brk button[data-b="2"]');
  const rep = await p.textContent('#sheetB');
  /This week: Leo/.test(rep) && /Rounds\s*2/.test(rep) && /Doing well/.test(rep) && /1 train spotted/.test(rep) ? ok('grown-ups corner shows this week: rounds, strengths, trains spotted') : fail('family', 'weekly report missing details');
  await p.click('#sheetX');
  await p.click('#qz .gt[data-g="count"]');
  for (let q = 0; q < 10; q++) { await answerAny(); await p.click('#nextQ'); }
  /Great place to stop/.test(await p.textContent('#qz')) && /Done for now/.test(await p.textContent('#pickG')) ? ok('after the set number of rounds, the summary suggests a break') : fail('family', 'no break suggestion');
  await p.click('#pickG');

  // Save codes keep the weekly log and drop anything unexpected.
  const kept = await p.evaluate(() => TC_TEST.decCode(TC_TEST.encCode(TC_TEST.me())).prog.log[TC_TEST.today()].r);
  kept === 3 ? ok('backup keeps the weekly log') : fail('family', `backup log rounds ${kept}`);
  const cleaned = await p.evaluate(() => { const bad = { id: 'x', name: 'Z', prog: { stars: 3, evil: '<img src=x onerror=alert(1)>', stats: { hack: { n: 9 } }, log: { 'nope': { r: 9 }, '2026-01-01': { r: 'x', q: { count: [5, 99] } } } } };
    const code = 'TC1-' + btoa(JSON.stringify(bad)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); const o = TC_TEST.decCode(code).prog;
    return !('evil' in o) && !o.stats.hack && !o.log.nope && o.log['2026-01-01'].r === 0 && o.log['2026-01-01'].q.count[1] === 5; });
  cleaned ? ok('save codes with unexpected data are cleaned') : fail('family', 'save code cleaning failed');
  p.errors.length ? fail('family', p.errors.join(' | ')) : ok('no page errors');
  await p.context().close();
}

async function checkFacts(browser) {
  console.log('Fact checks on generated questions (every type, every level)');
  const p = await newPage(browser);
  await p.waitForFunction(() => window.TC_TEST && TC_TEST.D);
  const res = await p.evaluate(() => {
    const T = TC_TEST, PAT = T.PAT, GOF = T.GOF, GR = T.GROUPS, ST = T.ST, gname = g => GR[g].name, bad = [], n = {};
    const seqOf = P => { const o = []; for (const s of P.st) { const g = GOF[s]; if (o[o.length - 1] !== g) o.push(g); } return o; };
    const hasRun = (a, b) => { for (let k = 0; k + b.length <= a.length; k++) if (b.every((x, j) => a[k + j] === x)) return true; return false; };
    for (const ty of ['who', 'next', 'which', 'end', 'count', 'north', 'compass']) for (const L of [1, 2, 3]) for (let t = 0; t < 60; t++) {
      const q = T.BUILD[ty](L); n[q.ty] = (n[q.ty] || 0) + 1; const f = q.focus;
      const wrong = (q.opts || []).filter(o => o && !o.ok), right = (q.opts || []).filter(o => o && o.ok);
      if (q.opts && !q.compass && right.length !== 1) bad.push(`${q.ty}: ${right.length} correct options: ${q.q}`);
      if (q.ty === 'next') {
        const [g0, g1] = f.gs; const ever = new Set();
        for (const P of PAT) { if (P.rb !== T.base(f.r) || String(P.d) !== String(f.d)) continue; const s = seqOf(P); const k = s.indexOf(g0); if (k >= 0 && k + 1 < s.length) ever.add(gname(s[k + 1])); }
        for (const o of wrong) if (ever.has(o.t || o.s)) bad.push(`next: "${o.s}" is the next stop at some time of day: ${q.q} (at ${gname(g0)})`);
        if (right[0].s !== gname(g1)) bad.push(`next: answer ${right[0].s} but map shows ${gname(g1)}`);
      }
      if (q.ty === 'end') {
        const ever = new Set(PAT.filter(P => P.rb === T.base(f.r) && String(P.d) === String(f.d)).map(T.dest));
        for (const o of wrong) if (ever.has(o.s)) bad.push(`end: "${o.s}" is a terminal of the ${f.r} at some time: ${q.q}`);
      }
      if (q.ty === 'which') {
        for (const o of wrong) for (const P of PAT) if (P.rb === o.id) { const s = seqOf(P); if (hasRun(s, f.gs) || hasRun(s, f.gs.slice().reverse())) { bad.push(`which: the ${o.id} also makes ${f.gs.map(gname).join(', ')}`); break; } }
      }
      if (q.ty === 'count') {
        const k = +right[0].s, a = f.gs[0], b = f.gs[f.gs.length - 1];
        for (const pi of T.D.can[f.r][f.d]) { const s = T.gseq(pi), i = s.indexOf(a), j = s.indexOf(b); if (i >= 0 && j >= 0 && j - i !== k) bad.push(`count: ${f.r} daytime patterns disagree (${k} vs ${j - i}): ${q.q}`); }
      }
      if (q.ty === 'north') {
        for (const g of f.gs) if (ST[GR[g].m[0]].boro !== 'M') bad.push(`north: ${gname(g)} is not in Manhattan`);
      }
      if (q.ty === 'who') {
        const want = [...new Set(GR[f.gs[0]].rs.map(r => ['GS', 'FS', 'H'].includes(r) ? 'S' : r))].sort().join();
        if (q.ans.slice().sort().join() !== want) bad.push(`who: ${gname(f.gs[0])} answer ${q.ans} vs station list ${want}`);
      }
      if (!q.focus && q.ty !== 'graph' && !(q.ty === 'clock')) bad.push(`${q.ty}: no map focus to check the answer`);
    }
    return { bad: [...new Set(bad)], n };
  });
  res.bad.length ? res.bad.slice(0, 12).forEach(b => fail('facts', b)) : ok(`${Object.values(res.n).reduce((a, b) => a + b, 0)} generated questions: no wrong choice is true at another time of day; Manhattan-only street numbers; answers match the station list`);
  const land = await p.evaluate(() => TC_TEST.LAND ? TC_TEST.LAND.map(b => b.code).sort().join('') : '');
  land === 'KMQSX' ? ok('map shows all five boroughs to scale') : fail('facts', `land shapes missing (${land})`);
  p.errors.length ? fail('facts', p.errors.join(' | ')) : ok('no page errors');
  await p.context().close();
}

async function checkStudyMap(browser) {
  console.log('Study map: find stations, check answers');
  const p = await newPage(browser, { bypassCSP: true });
  await p.addScriptTag({ content: AXE });
  const audit = async label => {
    const v = await p.evaluate(async () => (await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] } })).violations.map(x => `${x.id} (${x.nodes.length})`));
    v.length ? fail('a11y', `${label}: ${v.join(', ')}`) : ok(`${label}: no accessibility violations`);
  };
  await p.click('#pcancel').catch(() => {});
  await p.click('#mStudy'); await p.waitForTimeout(300);
  (await p.isVisible('#mq')) ? ok('study map has a station search') : fail('study', 'no search in study mode');
  (await p.isHidden('#spot')) ? ok('spotter mission hides in study mode') : fail('study', 'spotter card still showing');
  await p.fill('#mq', 'times sq'); await p.waitForTimeout(200);
  /Times Sq-42 St/.test(await p.textContent('#mres')) ? ok('search finds Times Sq-42 St') : fail('study', 'search did not find Times Sq');
  await p.click('#mres .mr'); await p.waitForTimeout(400);
  const st = await p.textContent('#sheetB');
  /Trains that stop here on weekdays in the daytime/.test(st) && /next stop/.test(st) ? ok('station sheet lists its daytime trains and next stops') : fail('study', 'station sheet incomplete');
  await audit('study map with a station');
  await p.click('#sheetB [data-line="1"]'); await p.waitForTimeout(400);
  /1 train/.test(await p.textContent('#sheetB')) && (await p.$$('#sheetB .lst')).length >= 38 ? ok('line sheet lists every stop of the 1') : fail('study', 'line sheet incomplete');
  await audit('line stop list');
  await p.click('#mLive'); await p.click('nav button[data-v=quizv]'); await p.click('#qz .gt[data-g="next"]');
  const i = await p.evaluate(() => TC_TEST.RND.q.opts.findIndex(o => o.ok)); await p.click(`#qz .op[data-i="${i}"]`);
  await p.click('#onMapQ'); await p.waitForTimeout(500);
  const fc = await p.textContent('#fcard');
  /comes/.test(fc) && (await p.evaluate(() => TC_TEST.MAP.study && TC_TEST.MAP.focus.gs.size === 2)) ? ok('"See it on the map" highlights both stops and explains') : fail('study', `check-on-map: ${fc}`);
  await audit('checking an answer on the map');
  await p.click('#fcBack'); await p.waitForTimeout(200);
  (await p.isVisible('#nextQ')) ? ok('back to the question, ready for the next one') : fail('study', 'question lost after checking the map');
  p.errors.length ? fail('study', p.errors.join(' | ')) : ok('no page errors');
  await p.context().close();
}

async function checkPause(browser) {
  console.log('Pause in the middle of a round');
  const p = await newPage(browser, { bypassCSP: true });
  await p.addScriptTag({ content: AXE });
  await p.click('#pcancel').catch(() => {});
  await p.click('nav button[data-v=quizv]'); await p.click('#qz .gt[data-g="count"]');
  const i = await p.evaluate(() => TC_TEST.RND.q.opts.findIndex(o => o.ok)); await p.click(`#qz .op[data-i="${i}"]`); await p.click('#nextQ');
  const q2 = await p.textContent('#qz .qt');
  await p.click('#qpause');
  /answered 1 of 10/.test(await p.textContent('#pz')) ? ok('Pause shows how far he got and that stars are saved') : fail('pause', 'pause message missing');
  const v = await p.evaluate(async () => (await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] } })).violations.map(x => `${x.id} (${x.nodes.length})`));
  v.length ? fail('a11y', `pause: ${v.join(', ')}`) : ok('pause menu: no accessibility violations');
  await p.click('#pzGo');
  !(await p.$('#pz')) && (await p.textContent('#qz .qt')) === q2 ? ok('Keep playing returns to the same question') : fail('pause', 'question changed after resuming');
  await p.click('#qpause'); await p.click('#qback');
  (await p.$('#qz .gt[data-g="clock"]')) && !(await p.evaluate(() => TC_TEST.RND.on)) ? ok('Pick another game ends the round and shows the games') : fail('pause', 'did not return to the games');
  const st = await p.evaluate(() => TC_TEST.PROG.stars);
  st >= 1 ? ok('stars earned before pausing are kept') : fail('pause', 'stars lost');
  await p.click('#qz .gt[data-g="clock"]');
  (await p.$('#qz .qt')) ? ok('a new game starts right away') : fail('pause', 'new game did not start');
  p.errors.length ? fail('pause', p.errors.join(' | ')) : ok('no page errors');
  await p.context().close();
}


async function checkRound5(browser) {
  console.log('Birthday surprise, train race, cab ride, line builder, dispatcher');
  const p = await newPage(browser, { bypassCSP: true, keepBday: true });
  await p.addScriptTag({ content: AXE });
  const audit = async label => {
    const v = await p.evaluate(async () => (await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] } })).violations.map(x => `${x.id} (${x.nodes.length})`));
    v.length ? fail('a11y', `${label}: ${v.join(', ')}`) : ok(`${label}: no accessibility violations`);
  };
  const step = async (ms, n, done) => { for (let i = 0; i < n; i++) { await p.clock.runFor(ms); await p.waitForTimeout(60); if (await done()) return true; } return false; };

  // Birthday: shows on launch, the gift gives the Skate Party Award and 7 stars once, the crest replays it.
  /Happy 7th Birthday, Rory!/.test(await p.textContent('#bday').catch(() => '')) && (await p.isVisible('#bday .crest')) ? ok('birthday surprise with the gold 7 crest shows on launch') : fail('round5', 'no birthday surprise on launch');
  await audit('birthday surprise');
  await p.click('#bdGo'); await p.waitForTimeout(300);
  const b1 = await p.evaluate(() => [TC_TEST.PROG.bday, TC_TEST.PROG.stars]);
  b1[0] && b1[1] === 7 && /Skate Party Award/.test(await p.textContent('#bdGift')) && /Happy 7th/.test(await p.textContent('#bdGift')) ? ok('opening the gift gives the Skate Party Award (Happy 7th) and 7 stars') : fail('round5', `gift gave ${JSON.stringify(b1)}`);
  await p.click('#bdGo'); await p.waitForTimeout(200);
  (await p.isHidden('#bday')) ? ok('"Let’s ride!" closes the surprise') : fail('round5', 'surprise did not close');
  await p.click('#pcancel').catch(() => {});
  await p.click('#crest'); await p.click('#bdGo'); await p.waitForTimeout(200);
  (await p.evaluate(() => TC_TEST.PROG.stars)) === 7 ? ok('the gold crest replays it; the gift is not given twice') : fail('round5', 'gift given twice');
  await p.click('nav button[data-v=drivev]');
  /Skate Party Award/.test(await p.textContent('#dv')) ? ok('the Skate Party Award shows in the card collection') : fail('round5', 'no bonus card on Drive');

  // Train race: two real trains heading to the same station; the result comes from the feed.
  await p.click('nav button[data-v=quizv]'); await audit('games with the new tiles');
  await p.click('#qz .gt[data-x=race]'); await p.waitForTimeout(300);
  const race = await p.evaluate(() => { const R = TC_TEST.RACE; if (R.none) return null; return R.L.map(L => { const T = TC_TEST.findT(L.id); const up = T ? TC_TEST.details(T).up : []; return { r: L.r, d: L.d, live: L.live, has: up.some(u => TC_TEST.GOF[u[0]] === R.g) }; }); });
  race && race.length === 2 && race.every(x => x.has) && race[0].d === race[1].d && race[0].r !== race[1].r && race[0].live === race[1].live ? ok(`race: ${race[0].r} vs ${race[1].r}, both heading the same way to the finish`) : fail('round5', `race setup ${JSON.stringify(race)}`);
  await audit('train race');
  const s0 = await p.evaluate(() => TC_TEST.PROG.stars);
  await p.click('#lanes .lane[data-k="0"]');
  (await p.evaluate(() => TC_TEST.RACE.pick)) === 0 ? ok('tapping a train locks in the guess') : fail('round5', 'guess not taken');
  const fin = await step(10000, 50, () => p.evaluate(() => !!TC_TEST.RACE.res));
  const rr = await p.evaluate(() => { const R = TC_TEST.RACE; return R.res ? { lost: !!R.res.lost, right: !!R.res.right, won: R.res.w ? R.L.indexOf(R.res.w) : -1, msg: R.res.msg } : null; });
  const s1 = await p.evaluate(() => TC_TEST.PROG.stars);
  fin && rr && !rr.lost && rr.won >= 0 && (s1 - s0 === (rr.won === 0 ? 2 : 0)) && /got to .* first!/.test(await p.textContent('#rfb')) ? ok(`race finished from the feed: ${rr.msg}`) : fail('round5', `race result ${JSON.stringify(rr)}, stars +${s1 - s0}`);

  await p.click('#rPick');
  // Cab ride from the Lines screen: next stop matches the feed; arrival switches to "Now at".
  await p.click('nav button[data-v=linev]'); await p.click('#lineChips .ch[data-r="A"]', { force: true }); await p.waitForTimeout(500);
  await p.click('#trains .tn', { force: true }); await p.click('#cabB'); await p.waitForTimeout(600);
  const cab = await p.evaluate(() => { const T = TC_TEST.findT(TC_TEST.CAB.id); if (!T) return null; const at = T.prev === T.next; return { at, want: TC_TEST.GROUPS[TC_TEST.GOF[at ? T.prev : T.next]].name, sign: document.querySelector('#cabI .sign').textContent }; });
  cab && cab.sign.endsWith(cab.want) && (await p.isVisible('#cabcv')) ? ok(`cab ride shows the view and the real next stop (${cab.want})`) : fail('round5', `cab ${JSON.stringify(cab)}`);
  await audit('cab ride');
  const arrived = await step(3000, 80, () => p.evaluate(() => TC_TEST.CAB.st.startsWith('at:') || TC_TEST.CAB.end));
  arrived && /Now at|finished/.test(await p.textContent('#cabI')) ? ok('arriving at a station switches the sign to "Now at"') : fail('round5', 'cab never reached a station');
  await p.click('#cabX');
  (await p.isHidden('#cabv')) && !(await p.evaluate(() => TC_TEST.CAB.id)) ? ok('leaving the cab closes it') : fail('round5', 'cab did not close');

  // Line builder: tap real stations, save, keep it in the save code.
  await p.click('nav button[data-v=quizv]'); await p.click('#qz .gt[data-x=build]'); await p.waitForTimeout(500);
  const box = await p.locator('#cv').boundingBox();
  for (let k = 0; k < 3; k++) {
    const pt = await p.evaluate(k => { const cv = document.querySelector('#cv'), r = cv.getBoundingClientRect(); const ps = TC_TEST.MAP.stp.filter(q => document.elementFromPoint(r.x + q[0], r.y + q[1]) === cv && !TC_TEST.BL.s.includes(q[2]) && TC_TEST.MAP.stp.every(o => o[2] === q[2] || Math.hypot(o[0] - q[0], o[1] - q[1]) > 3)); const q = ps[Math.floor(ps.length * (.25 + k * .2))]; return q ? [q[0], q[1]] : null; }, k);
    if (pt) { await p.mouse.click(box.x + pt[0], box.y + pt[1]); await p.waitForTimeout(150); }
  }
  /3 stops/.test(await p.textContent('#bcard')) && /miles/.test(await p.textContent('#bcard')) ? ok('builder: tapping 3 stations makes a 3-stop line with its length') : fail('round5', `builder card: ${await p.textContent('#bcard')}`);
  await audit('line builder');
  const sb = await p.evaluate(() => TC_TEST.PROG.stars);
  await p.fill('#bN', 'k9'); await p.click('#bcard .bcols button[data-c="3"]'); await p.click('#bS'); await p.waitForTimeout(300);
  const ml = await p.evaluate(() => { const L = TC_TEST.PROG.ml[0]; return L && { n: L.n, c: L.c, same: L.s.map(id => TC_TEST.GOF[TC_TEST.SIDX.get(id)]).join() === TC_TEST.BL.s.join(), stars: TC_TEST.PROG.stars }; });
  ml && ml.n === 'K9' && ml.c === 3 && ml.same && ml.stars === sb + 3 ? ok('saving keeps the stations, name and color, and gives 3 stars') : fail('round5', `saved line ${JSON.stringify(ml)}`);
  const kept = await p.evaluate(() => { const o = TC_TEST.decCode(TC_TEST.encCode(TC_TEST.me())).prog; const bad = { id: 'x', prog: { ml: [{ n: '<b>', c: 99, s: ['<img src=x>', '101', '101', '103'] }, { n: 'Q', c: 1, s: ['101'] }, 'junk'], bday: 'yes', raceok: 50, race: 2 } };
    const b = TC_TEST.decCode('TC1-' + btoa(JSON.stringify(bad)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')).prog;
    return o.ml.length === 1 && o.ml[0].n === 'K9' && b.ml.length === 1 && b.ml[0].n === 'B' && b.ml[0].c === 7 && b.ml[0].s.join() === '101,103' && b.bday === true && b.raceok === 2; });
  kept ? ok('save codes keep built lines and clean bad line data') : fail('round5', 'built-line save code check failed');
  await p.click('#bX');
  (await p.isVisible('#mtool')) && (await p.isHidden('#bcard')) ? ok('closing the builder returns to the live map') : fail('round5', 'builder did not close');

  // Dispatcher: send 10 trains, hold one, finish with 1 to 3 stars.
  await p.click('nav button[data-v=quizv]'); await p.click('#qz .gt[data-x=dsp]'); await p.click('#dpL button[data-r="A"]'); await p.waitForTimeout(200);
  await audit('dispatcher');
  await p.click('#dSend'); await p.waitForTimeout(100);
  await p.click('#dtr .tn'); const held = await p.evaluate(() => TC_TEST.DSP.tr[0].hold);
  await p.click('#dtr .tn'); const free = await p.evaluate(() => !TC_TEST.DSP.tr[0].hold);
  held && free ? ok('tapping a train holds it; tapping again lets it go') : fail('round5', 'hold toggle failed');
  const ds0 = await p.evaluate(() => TC_TEST.PROG.stars);
  const ended = await step(800, 400, async () => { if (await p.$('#dAgain')) return true; const sendBtn = await p.$('#dSend:not([disabled])'); if (sendBtn) await sendBtn.click(); return false; });
  const de = await p.evaluate(() => [TC_TEST.PROG.dsp, TC_TEST.PROG.dspb, TC_TEST.PROG.stars]);
  ended && de[0] === 1 && de[1] >= 1 && de[2] - ds0 === de[1] && /All 10 trains arrived/.test(await p.textContent('#qz')) ? ok(`dispatcher: all 10 trains delivered, ${de[1]} star(s)`) : fail('round5', `dispatcher ${JSON.stringify(de)}`);
  p.errors.length ? fail('round5', p.errors.join(' | ')) : ok('no page errors');
  await p.context().close();
}


async function checkSkate(browser) {
  console.log('Scooter party (skill)');
  const p = await newPage(browser, { bypassCSP: true });
  await p.addScriptTag({ content: AXE });
  const audit = async label => {
    const v = await p.evaluate(async () => (await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] } })).violations.map(x => `${x.id} (${x.nodes.length})`));
    v.length ? fail('a11y', `${label}: ${v.join(', ')}`) : ok(`${label}: no accessibility violations`);
  };
  const S = () => p.evaluate(() => { const K = TC_TEST.SK, G = TC_TEST.PROG; return { ph: K.ph, t: K.t, pop: K.pop && K.pop.q, msg: K.res && K.res.msg, score: K.score, runs: K.runs, over: K.over, stars: G.stars, skl: G.skl.slice(), skm: G.skm.slice(), reps: (G.skr.bar || 0), bday: G.bday }; });
  // popAt: seconds into the roll to tap POP (null = never); tricks: [seconds into the air, trick]; key: pop with the space bar
  const ride = async (popAt, tricks = [], key) => {
    await p.click('#skGo');
    if (popAt != null) { while ((await S()).t < popAt - 0.02) await p.clock.runFor(16); key ? await p.keyboard.press(' ') : await p.tap('#skPop'); }
    for (let i = 0; i < 200 && (await S()).ph === 'roll'; i++) await p.clock.runFor(16);
    for (const [at, k] of tricks) { while ((await S()).t < at) await p.clock.runFor(16); await p.tap(`#skP button[data-k="${k}"]`); }
    for (let i = 0; i < 200 && (await S()).ph !== 'ready'; i++) await p.clock.runFor(100);
    return S();
  };
  await p.click('nav button[data-v=quizv]'); await p.click('#qz .gt[data-x=sk]'); await p.waitForTimeout(400);
  const s0 = await S();
  (await p.evaluate(() => TC_TEST.SK.mode)) === 'pit' && /Bar spin/.test(await p.textContent('#skP .sk-it.cur')) && (await p.$$('#skP .sk-it.cur')).length === 1 && (await p.getAttribute('#skP button[data-z="1"]', 'aria-disabled')) === 'true' && (await p.getAttribute('#skP button[data-z="2"]', 'aria-disabled')) === 'true'
    ? ok('starts in the foam pit: only Bar spin can be learned; medium and big jumps are locked') : fail('skate', 'start state wrong');
  await audit('scooter party');
  await p.tap('#skP .sk-it[data-info="nof"]'); const m1 = await p.textContent('#skMsg');
  await p.tap('#skP button[data-z="1"]', { force: true }); const m2 = await p.textContent('#skMsg');
  await p.tap('#skP .sk-it[data-info="bar"]'); const m3 = await p.textContent('#skMsg');
  /No-footer.*locked/.test(m1) && /medium jump opens when you master 2/.test(m2) && /0 of 3 clean landings/.test(m3) && (await p.evaluate(() => TC_TEST.SK.size)) === 0
    ? ok('tapping a trick card or a locked jump explains it (touch taps)') : fail('skate', `info taps: ${m1} | ${m2} | ${m3}`);
  let r = await ride(null, [[0.1, 'bar']]);
  r.pop === 'miss' && /Splash/.test(r.msg) && r.reps === 0 ? ok('no pop: too little air to finish the trick, no credit') : fail('skate', `no-pop run: ${JSON.stringify(r)}`);
  r = await ride(1.5, [[0.1, 'bar']]);
  r.pop === 'early' && /Splash/.test(r.msg) && r.reps === 0 ? ok('popping too early: no credit') : fail('skate', `early run: ${JSON.stringify(r)}`);
  await p.click('#skGo'); await p.clock.runFor(600); await audit('scooter party: pop meter');
  while ((await S()).ph !== 'ready') await p.clock.runFor(100);
  r = await ride(2.1, [[0.05, 'bar']], true);
  r.pop === 'perfect' && r.reps === 1 && /1 of 3/.test(r.msg) ? ok('perfect pop (space bar) plus a finished bar spin: 1 of 3 clean landings') : fail('skate', `rep 1: ${JSON.stringify(r)}`);
  r = await ride(2.1, [[0.05, 'bar']]); r = await ride(2.05, [[0.05, 'bar']]);
  r.skl.includes('bar') && r.stars === s0.stars + 1 && /learned Bar spin/.test(r.msg) ? ok('3 clean landings learn Bar spin (+1 star)') : fail('skate', `learn: ${JSON.stringify(r)}`);
  await p.click('#skP button[data-m="ramp"]');
  r = await ride(null);
  r.score === 0 && r.runs === 1 && /Came up short/.test(r.msg) ? ok('ramp without a pop: comes up short on the table, no points') : fail('skate', `short: ${JSON.stringify(r)}`);
  r = await ride(2.1, [[0.05, 'bar']]);
  r.score === 150 && r.skm.includes('bar') && r.stars === s0.stars + 2 && /No-footer is unlocked/.test(r.msg) ? ok('bar spin with a perfect pop on the ramp: 150 points, mastered (+1 star), No-footer unlocks') : fail('skate', `master: ${JSON.stringify(r)}`);
  r = await ride(2.1, [[0.8, 'bar']]);
  r.score === 150 && r.runs === 3 && /Bail/.test(r.msg) ? ok('starting the trick too late: bail, no points this run') : fail('skate', `bail: ${JSON.stringify(r)}`);
  for (let i = 0; i < 7; i++) r = await ride(null);
  r.over === 0 && r.runs === 10 && r.stars === s0.stars + 2 && !r.bday && /no stars this time/.test(await p.textContent('#skP')) ? ok('a party under 1,000 points ends with no stars and no award') : fail('skate', `0-star end: ${JSON.stringify(r)}`);
  await audit('scooter party: no-star end');
  await p.click('#skNew');
  const reset = await S();
  reset.over === null && reset.runs === 0 && reset.score === 0 ? ok('"Try again" starts a new party') : fail('skate', 'try again did not reset');
  const kept = await p.evaluate(() => { const o = TC_TEST.decCode(TC_TEST.encCode(TC_TEST.me())).prog; const bad = { id: 'x', prog: { skl: ['bar', '<img>'], skm: ['bar', 'whip', '<x>'], skr: { bar: 9, nof: 2, x: 5 }, skb: -5 } };
    const b = TC_TEST.decCode('TC1-' + btoa(JSON.stringify(bad)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')).prog;
    return o.skm.includes('bar') && o.skl.includes('bar') && b.skl.join() === 'bar' && b.skm.join() === 'bar' && b.skr.bar === 3 && b.skr.nof === 2 && !('x' in b.skr) && b.skb === 0; });
  kept ? ok('save codes keep learned and mastered tricks and clean bad ones') : fail('skate', 'save code check failed');
  await p.click('#skX');
  (await p.isHidden('#skv')) && !(await p.evaluate(() => TC_TEST.SK.on)) ? ok('leaving the park closes it') : fail('skate', 'did not close');
  p.errors.length ? fail('skate', p.errors.join(' | ')) : ok('no page errors');
  await p.context().close();
}


async function checkRedTeam(browser) {
  console.log('Red-team: phones on their side, small phones, dialogs, progress taps, save codes');
  const hitOK = (p, sel) => p.evaluate(sel => { const el = document.querySelector(sel); if (!el) return false; el.scrollIntoView({ block: 'center' }); const r = el.getBoundingClientRect(); if (!r.width) return false; const t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return t === el || el.contains(t); }, sel);
  // phone on its side
  let p = await newPage(browser, { viewport: { width: 844, height: 390 }, isMobile: true, keepBday: true });
  (await hitOK(p, '#bdX')) && (await hitOK(p, '#bdGo')) ? ok('landscape: birthday close and gift buttons are reachable') : fail('redteam', 'landscape birthday buttons cut off');
  await p.tap('#bdX'); await p.tap('#pcancel').catch(() => {});
  await p.tap('nav button[data-v=linev]'); await p.tap('#lineChips .ch[data-r="A"]', { force: true }); await p.waitForTimeout(400);
  const rows = await p.evaluate(() => [...document.querySelectorAll('#strip .st')].filter(e => { const r = e.getBoundingClientRect(); if (!r.height || r.top < 0 || r.bottom > innerHeight) return false; const t = document.elementFromPoint(r.x + 30, r.y + r.height / 2); return e.contains(t); }).length);
  rows >= 4 ? ok(`landscape: Lines shows ${rows} stations next to the line info`) : fail('redteam', `landscape Lines shows ${rows} stations`);
  for (const v of ['mapv', 'linev', 'quizv', 'drivev']) { await p.tap(`nav button[data-v=${v}]`); await p.waitForTimeout(150); if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) fail('redteam', `landscape ${v}: page wider than the screen`); }
  await p.tap('nav button[data-v=quizv]'); await p.tap('#qz .gt[data-x=sk]'); await p.waitForTimeout(300);
  (await hitOK(p, '#skGo')) && (await hitOK(p, '#skP .sk-it')) && (await p.evaluate(() => document.querySelector('#skcv').clientHeight)) >= 200 ? ok('landscape: Scooter Party shows the park beside the controls') : fail('redteam', 'landscape scooter layout');
  (await p.evaluate(() => document.querySelector('#app').inert)) ? ok('the app behind a full-screen game is inert') : fail('redteam', 'background not inert under the scooter overlay');
  await p.tap('#skX'); !(await p.evaluate(() => document.querySelector('#app').inert)) ? ok('closing it makes the app usable again') : fail('redteam', 'app stayed inert');
  p.errors.length ? fail('redteam', p.errors.join(' | ')) : ok('landscape: no page errors');
  await p.context().close();
  // small phone
  p = await newPage(browser, { viewport: { width: 320, height: 568 }, isMobile: true });
  await p.tap('#pcancel').catch(() => {}); await p.tap('nav button[data-v=quizv]'); await p.tap('#qz .gt[data-x=build]'); await p.waitForTimeout(300);
  const ctl = []; for (const s of ['#zin', '#zout', '#zfit', '#bU', '#bS', '#bSty']) if (!(await hitOK(p, s))) ctl.push(s);
  const mapLeft = await p.evaluate(() => document.querySelector('#bcard').getBoundingClientRect().top - document.querySelector('#mapv').getBoundingClientRect().top);
  !ctl.length && mapLeft >= 240 ? ok(`small phone: builder leaves ${Math.round(mapLeft)}px of map and every control reachable`) : fail('redteam', `small phone builder: covered ${ctl.join(',')}, map ${mapLeft}px`);
  await p.tap('#bSty'); (await p.isVisible('#bN')) ? ok('small phone: "Color" opens the name and colors') : fail('redteam', 'name and color did not open');
  await p.tap('#bX'); await p.tap('nav button[data-v=quizv]'); await p.tap('#myprog'); await p.tap('#qz .sk[data-g="next"]');
  (await p.evaluate(() => TC_TEST.RND.on && TC_TEST.RND.game === 'next')) ? ok('tapping a game on My progress starts it') : fail('redteam', 'progress row did nothing');
  const cap = await p.evaluate(() => TC_TEST.decCode('TC1-' + btoa(JSON.stringify({ id: 'x', prog: { stars: 1e12 } })).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')).prog.stars);
  cap === 1e6 ? ok('save codes cap stars at 1,000,000') : fail('redteam', `stars from a save code: ${cap}`);
  p.errors.length ? fail('redteam', p.errors.join(' | ')) : ok('small phone: no page errors');
  await p.context().close();
}

async function checkAccessibility(browser) {
  console.log('Accessibility (WCAG 2.2 AA, axe-core) and security policy');
  const p = await newPage(browser, { bypassCSP: true });
  await p.addScriptTag({ content: AXE });
  const audit = async label => {
    const v = await p.evaluate(async () => (await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] } })).violations.map(x => `${x.id} (${x.nodes.length})`));
    v.length ? fail('a11y', `${label}: ${v.join(', ')}`) : ok(`${label}: no violations`);
  };
  await audit('map');
  await p.click('nav button[data-v=linev]'); await p.waitForTimeout(400); await audit('lines');
  await p.click('nav button[data-v=quizv]'); await audit('games');
  await p.click('#qz .gt[data-g="compass"]'); await audit('a question');
  await p.click('nav button[data-v=drivev]'); await audit('drive');
  await p.click('#info'); await p.waitForTimeout(300); await audit('grown-ups corner');
  await p.context().close();
  // Security: page must not load anything from third parties except the MTA feed.
  const s = await newPage(browser);
  const hosts = new Set();
  s.on('request', r => hosts.add(new URL(r.url()).host));
  await s.reload(); await s.waitForTimeout(1500);
  const base = new URL(BASE).host;
  const outside = [...hosts].filter(h => h !== base && h !== 'api-endpoint.mta.info');
  outside.length ? fail('security', `contacts ${outside.join(', ')}`) : ok('only talks to its own site and the MTA feed');
  const csp = await s.getAttribute('meta[http-equiv="Content-Security-Policy"]', 'content');
  /script-src 'self'(;|$)/.test(csp || '') ? ok('Content-Security-Policy blocks inline and third-party scripts') : fail('security', 'CSP missing or weak');
  /noindex/.test((await s.getAttribute('meta[name="robots"]', 'content')) || '') ? ok('search engines are asked not to list the site') : fail('security', 'robots noindex missing');
  s.errors.length ? fail('security', s.errors.join(' | ')) : ok('no policy violations or page errors');
  await s.context().close();
}

(async () => {
  const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH, args: ['--no-sandbox'] } : {});
  for (const check of [checkLive, checkFacts, checkGames, checkPlayersAndSaving, checkFamilyFeatures, checkStudyMap, checkPause, checkRound5, checkSkate, checkRedTeam, checkAccessibility].filter(c => !process.env.ONLY || c.name === process.env.ONLY)) {
    try { await check(browser); } catch (e) { fail(check.name, e.message.split('\n').slice(0, process.env.ONLY ? 4 : 1).join(' ')); }
  }
  await browser.close();
  console.log(failures.length ? `\n${failures.length} FAILED` : '\nALL CHECKS PASSED');
  process.exit(failures.length ? 1 : 0);
})();

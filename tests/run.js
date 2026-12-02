// Train Control release checks. Every check must pass before the site deploys.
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

async function newPage(browser, opts = {}) {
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
  await p.reload(); await p.waitForTimeout(1500);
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
  s.errors.length ? fail('security', s.errors.join(' | ')) : ok('no policy violations or page errors');
  await s.context().close();
}

(async () => {
  const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH, args: ['--no-sandbox'] } : {});
  for (const check of [checkLive, checkGames, checkPlayersAndSaving, checkAccessibility]) {
    try { await check(browser); } catch (e) { fail(check.name, e.message.split('\n')[0]); }
  }
  await browser.close();
  console.log(failures.length ? `\n${failures.length} FAILED` : '\nALL CHECKS PASSED');
  process.exit(failures.length ? 1 : 0);
})();

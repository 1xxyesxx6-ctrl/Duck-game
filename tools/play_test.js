#!/usr/bin/env node
/* Duck Dunk Diving - plays the game in a headless browser, in real time, with uneven frames (screens never draw evenly
   long frames, and a robot player at exactly 1/60 s once hid a bug that killed every bike run).

   node tools/play_test.js [race|wrestle|all] [--shots DIR] [--runs N] [--size WxH]

   Runs take turns at 1280x720 and 390x844 (a phone), unless --size names one.

   Serves the folder itself. Fails on any error in the page. Needs Playwright (require('playwright')). */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');

const ROOT = path.join(__dirname, '..');
const args = process.argv.slice(2), what = args.find((a) => !a.startsWith('--')) || 'all';
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const SHOTS = opt('shots', null), RUNS = +opt('runs', 1), SIZE = opt('size', null);
const sizeOf = (n) => (SIZE ? SIZE.split('x').map(Number) : n % 2 ? [390, 844] : [1280, 720]);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };

function serve() {
  return new Promise((res) => {
    const srv = http.createServer((q, r) => {
      const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html'));
      if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
      r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
      fs.createReadStream(f).pipe(r);
    }).listen(0, () => res(srv));
  });
}

// in the page: frames 6 to 45 ms apart, never even
const UNEVEN = `(() => { const raf = (cb) => setTimeout(() => cb(performance.now()), 6 + Math.random() * 39); window.requestAnimationFrame = raf; })();`;
// in the page: no CrazyGames SDK (it is not reachable from here, and tests must not wait for it)
async function open(browser, w, h, uneven) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/crazygames|ERR_|Failed to load resource/i.test(m.text())) errors.push('console: ' + m.text()); });
  await page.route(/crazygames/, (r) => r.abort());
  if (uneven) await page.addInitScript(UNEVEN);
  await page.goto(BASE + '/index.html');
  await page.waitForFunction(() => window.DDD && DDD.game && DDD.game.started, null, { timeout: 20000 });
  // a player who has learned the three lessons
  await page.evaluate(() => {
    const S = DDD.debug.SAVE;
    Object.assign(S.stats, { dive_best: 5, swim_best: 6, bike_best: 4, runs: 3 });
    Object.assign(S, { intro: true, told: { dive: true, swim: true, bike: true } });
  });
  return { page, errors };
}

// the robot player for the race, run in the page on every frame
const RACE_BOT = () => {
  const D = window.DDD, R = D.debug.R, race = D.games.find((g) => g.id === 'race'), S = race.test.S;
  const dive = D.games.find((g) => g.id === 'dive').test;
  let held = false, log = [], lastLeg = -1, lastPhase = '';
  const press = (on) => { if (on !== held) { held = on; D.input(on ? 'keydown' : 'keyup'); } };
  function think() {
    if (S.phase !== lastPhase || S.leg !== lastLeg) { log.push({ leg: S.leg, phase: S.phase, clock: +S.clock.toFixed(2) }); lastLeg = S.leg; lastPhase = S.phase; }
    if (D.game.overlay || S.phase !== 'run') return press(false);
    const id = S.cur.id;
    if (id === 'swim') {
      if (R.phase === 'ready') return press(!held);        // tap to go
      const d = R.duck, o = R.junk.find((q) => !q.passed && q.x > d.x - 60);
      const want = o ? o.lane : 0;
      press(d.y + d.vy * 0.12 > want + 6);
    } else if (id === 'bike') {
      if (R.phase === 'ready') return press(!held);
      press(!!R.bike.on);                                    // pedal on the roofs, let go in the air
    } else {
      if (R.phase === 'aim') {
        const ring = R.ring, at = ring.base + ring.amp * Math.sin((R.time + 1.45) * ring.spd + ring.ph);
        R.botWant = (dive.solveV(at, R.wind) - dive.VMIN) / (dive.VMAX - dive.VMIN);
        return press(true);
      }
      if (R.phase === 'charge') return press(!(R.pdir > 0 && R.power >= R.botWant));
      press(false);
    }
  }
  (function loop() { think(); if (!window.__botStop) requestAnimationFrame(loop); })();
  window.__botLog = log;
};

async function shot(page, name) {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: path.join(SHOTS, name + '.png') });
}

async function raceRun(browser, w, h, n) {
  const { page, errors } = await open(browser, w, h, true);
  await page.evaluate(() => DDD.debug.setMode('train'));
  await shot(page, `train_${w}x${h}`);
  await page.evaluate(() => DDD.debug.startRun('race'));
  await page.evaluate(RACE_BOT);
  const t0 = Date.now(), seen = {};
  for (;;) {
    const st = await page.evaluate(() => { const S = DDD.games.find((g) => g.id === 'race').test.S; return { leg: S.leg, phase: S.phase, mode: DDD.game.mode, ov: DDD.game.overlay, rp: DDD.debug.R.phase, si: DDD.story.i }; });
    const key = st.mode === 'story' ? 'story' + st.si : st.ov ? 'over' : st.phase + st.leg;
    const wait = { run0: 2500, done2: 1500 }[key] || (st.mode === 'story' ? 1800 : 900);   // the result's banner and bubble; a caption typed out
    if (!seen[key]) { seen[key] = 1; await page.waitForTimeout(wait); await shot(page, `race${n}_${w}x${h}_${key}`); }
    if (st.mode === 'story') { await page.evaluate(() => DDD.input('keydown')); await page.waitForTimeout(250); }
    if (st.ov === 'over') break;
    if (Date.now() - t0 > 150000) { errors.push('race did not end in 150 s: ' + JSON.stringify(st)); break; }
    await page.waitForTimeout(200);
  }
  const res = await page.evaluate(() => { window.__botStop = true; const S = DDD.games.find((g) => g.id === 'race').test.S;
    return { won: S.won, clock: +S.clock.toFixed(2), margin: +S.margin.toFixed(2), robo: S.robo.map((t) => +t.toFixed(2)), crashes: DDD.debug.SAVE.stats.race_crashes || 0,
      score: DDD.debug.R.score, log: window.__botLog, news: DDD.debug.R.news, told: DDD.debug.SAVE.told.race_end || false }; });
  await page.close();
  return { res, errors };
}

let BASE;
(async () => {
  const srv = await serve();
  BASE = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch();
  let bad = 0;
  try {
    if (what === 'race' || what === 'all') {
      for (let n = 0; n < RUNS; n++) {
        const [w, h] = sizeOf(n);
        const { res, errors } = await raceRun(browser, w, h, n);
        console.log(`race ${n + 1} at ${w}x${h}: ${res.won ? 'WON' : 'lost'} in ${res.clock}s (Robo ${res.robo.join(' + ')}), margin ${res.margin}, crashes ${res.crashes}, score ${res.score}, ending shown: ${res.told}`);
        console.log('  legs: ' + res.log.map((e) => `${e.leg}:${e.phase}@${e.clock}`).join('  ') + '  news: ' + res.news.join(' | '));
        if (errors.length) { bad++; console.log('  ERRORS:\n  ' + errors.join('\n  ')); }
      }
    }
  } finally {
    await browser.close();
    srv.close();
  }
  console.log(bad ? 'FAIL' : 'PASS');
  process.exit(bad ? 1 : 0);
})();

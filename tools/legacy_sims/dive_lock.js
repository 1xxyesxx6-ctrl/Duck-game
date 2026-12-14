// (diagnostic: looks for a dive that never ends) a sloppy robot diver on each difficulty: it aims AIM px off (a normal spread) and lets go up to LATE s late.
// Usage: node sloppy_dive.js RUNS AIM LATE
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = process.env.DUCK_ROOT || path.resolve(__dirname, '../..'), RUNS = +(process.argv[2] || 30), AIM = +(process.argv[3] || 40), LATE = +(process.argv[4] || 0.05);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };
const srv = http.createServer((q, r) => {
  const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html'));
  if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(r);
});
(async () => {
  await new Promise((r) => srv.listen(0, r));
  const browser = await chromium.launch(), errors = [];
  const page = await browser.newPage({ viewport: { width: 320, height: 180 } });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route(/crazygames/, (r) => r.abort());
  await page.goto('http://127.0.0.1:' + srv.address().port + '/index.html');
  await page.waitForFunction(() => window.DDD && DDD.game && DDD.game.started, null, { timeout: 20000 });
  for (const tier of (process.env.TIERS || '0,1,2,3,4').split(',').map(Number)) {
    const res = await page.evaluate(({ tier, RUNS, AIM, LATE }) => {
      const D = DDD, S = D.debug.SAVE, dive = D.games.find((g) => g.id === 'dive').test;
      Object.assign(S.stats, { dive_best: 30, runs: 9, dive_pts: 5 * 8 * 7 });
      Object.assign(S, { intro: true, told: { dive: true } });
      const gauss = () => { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
      const out = [], ends = {}, locks = [], capped = [];
      for (let run = 0; run < RUNS; run++) {
        D.game.overlay = null; D.debug.startRun('dive', tier);
        const R = D.debug.R;
        if (R.diff !== tier) throw new Error('tier ' + R.diff);
        let held = false, want = 0, late = 0, over = 0, ph = '', phT = 0, locked = null;
        const press = (on) => { if (on !== held) { held = on; D.input(on ? 'keydown' : 'keyup'); } };
        for (let i = 0; i < 60 * 900 && !D.game.overlay; i++) {
          if (R.phase === 'aim' && !held) {
            const ring = R.gold && Math.random() < 0.5 ? R.gold : R.ring, off = AIM * gauss();
            let at = ring.x;
            for (let k = 0; k < 4; k++) {
              const v = dive.solveV(at + off, R.wind);
              want = (v - dive.VMIN) / (dive.VMAX - dive.VMIN);
              at = ring.base + ring.amp * Math.sin((R.time + want / R.pspeed + dive.flightT(v)) * ring.spd + ring.ph);
            }
            late = Math.random() * LATE; over = 0;
            press(true);
          } else if (R.phase === 'charge') {
            if (R.pdir > 0 && R.power >= Math.min(want, 0.98)) over += 1 / 60;   // out of reach: full power (it never flaps)
            if (over > late) press(false);
          } else if (R.phase !== 'aim') press(false);
          D.debug.step(1 / 60);
          if (R.phase !== ph) { ph = R.phase; phT = 0; } else phT += 1 / 60;
          if (ph !== 'aim' && phT > 12) {
            const d = R.duck;
            locked = { phase: ph, secs: +phT.toFixed(1), score: R.score, x: Math.round(d.x), y: Math.round(d.y), vx: Math.round(d.vx), vy: Math.round(d.vy), wind: Math.round(R.wind),
              ball: R.ball && { x: Math.round(R.ball.x), n: R.ball.n }, gulls: R.gulls.length, hoop: !!R.hoop, pose: d.pose, rim: d.rim, wall: d.wall, flaps: d.flaps };
            break;
          }
        }
        if (locked) locks.push(locked);
        else if (!D.game.overlay) capped.push(R.score);
        press(false);
        out.push(R.score);
        const why = D.game.overlay ? R.end : 'STUCK:' + R.phase;
        ends[why] = (ends[why] || 0) + 1;
      }
      out.sort((a, b) => a - b);
      return { locks: locks, capped: capped, median: out[Math.floor(out.length / 2)], mean: +(out.reduce((a, b) => a + b, 0) / out.length).toFixed(1), zero: out.filter((s) => s === 0).length, ends: ends };
    }, { tier, RUNS, AIM, LATE });
    if (res.locks.length) console.log('LOCKS on tier ' + tier + ': ' + JSON.stringify(res.locks));
    if (res.capped.length) console.log('still going after 900 s on tier ' + tier + ', scores: ' + JSON.stringify(res.capped));
    console.log('tier ' + tier + ': score median ' + res.median + '  mean ' + res.mean + '  runs with 0: ' + res.zero + '/' + RUNS + '  ended by ' + JSON.stringify(res.ends));
  }
  console.log(errors.length ? 'errors: ' + errors.join(' | ') : 'no errors');
  await browser.close(); srv.close();
})();

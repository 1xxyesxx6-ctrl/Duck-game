// (diagnostic copy: dumps the duck when a run never ends) a sloppy robot diver on each difficulty: it aims AIM px off (a normal spread) and lets go up to LATE s late.
// Usage: node sloppy_dive.js RUNS AIM LATE
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = (process.env.DUCK_ROOT || path.resolve(__dirname, '../..')), RUNS = +(process.argv[2] || 30), AIM = +(process.argv[3] || 40), LATE = +(process.argv[4] || 0.05);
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
  for (const tier of [0]) {
    const res = await page.evaluate(({ tier, RUNS, AIM, LATE }) => {
      const D = DDD, S = D.debug.SAVE, dive = D.games.find((g) => g.id === 'dive').test;
      Object.assign(S.stats, { dive_best: 30, runs: 9, dive_pts: 5 * 8 * 7 });
      Object.assign(S, { intro: true, told: { dive: true } });
      const gauss = () => { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
      const out = [], ends = {};
      for (let run = 0; run < RUNS; run++) {
        D.game.overlay = null; D.debug.startRun('dive', tier);
        const R = D.debug.R;
        if (R.diff !== tier) throw new Error('tier ' + R.diff);
        let held = false, want = 0, late = 0, over = 0;
        const press = (on) => { if (on !== held) { held = on; D.input(on ? 'keydown' : 'keyup'); } };
        for (let i = 0; i < 60 * 60 && !D.game.overlay; i++) {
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
            if (R.pdir > 0 && R.power >= want) over += 1 / 60;
            if (over > late) press(false);
          } else if (R.phase !== 'aim') press(false);
          const pt0 = R.pt, ph0 = R.phase;
          D.debug.step(1 / 60);
          if (R.phase === ph0 && R.pt === pt0 && R.phase !== 'aim') {
            (window.__frozen = window.__frozen || []).push({ i: i, phase: R.phase, pt: R.pt, mode: D.game.mode, overlay: D.game.overlay, busy: D.ads.busy, demo: D.ads.demo && D.ads.demo.type,
              live: D.ads.live, game: D.shell.game() && D.shell.game().id, held: held, R_is: R === D.debug.R, keys: Object.keys(R).length });
            break;
          }
        }
        press(false);
        out.push(R.score);
        const why = D.game.overlay ? R.end : 'STUCK:' + R.phase;
        if (!D.game.overlay) {
          const d = R.duck;
          (window.__stuck = window.__stuck || []).push({ x: Math.round(d.x), y: Math.round(d.y), vx: Math.round(d.vx), vy: Math.round(d.vy), vis: d.vis, wall: d.wall, rim: d.rim,
            flaps: d.flaps, ball: R.ball && { x: Math.round(R.ball.x), n: R.ball.n }, gulls: R.gulls.map((g) => ({ x: Math.round(g.x), y: Math.round(g.y), hit: g.hit })),
            ring: Math.round(R.ring.x), wind: Math.round(R.wind), score: R.score, pt: +R.pt.toFixed(2), phase: R.phase });
        }
        ends[why] = (ends[why] || 0) + 1;
      }
      out.sort((a, b) => a - b);
      return { frozen: window.__frozen || [], stuck: window.__stuck || [], median: out[Math.floor(out.length / 2)], mean: +(out.reduce((a, b) => a + b, 0) / out.length).toFixed(1), zero: out.filter((s) => s === 0).length, ends: ends };
    }, { tier, RUNS, AIM, LATE });
    res.frozen.forEach((x) => console.log('  FROZEN ' + JSON.stringify(x)));
    res.stuck.forEach((x) => console.log('  STUCK ' + JSON.stringify(x)));
    console.log('tier ' + tier + ': score median ' + res.median + '  mean ' + res.mean + '  runs with 0: ' + res.zero + '/' + RUNS + '  ended by ' + JSON.stringify(res.ends));
  }
  console.log(errors.length ? 'errors: ' + errors.join(' | ') : 'no errors');
  await browser.close(); srv.close();
})();

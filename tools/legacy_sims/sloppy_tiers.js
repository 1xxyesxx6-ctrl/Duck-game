// a sloppy robot swimmer (sees LAG frames late, aims up to NOISE/2 off), on each difficulty. Usage: node sloppy_tiers.js RUNS LAG NOISE
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = (process.env.DUCK_ROOT || path.resolve(__dirname, '../..')), RUNS = +(process.argv[2] || 12), LAG = +(process.argv[3] || 6), NOISE = +(process.argv[4] || 40);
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
  for (const tier of (process.argv[5] || '0,1,2,3,4').split(',').map(Number)) {
    const res = await page.evaluate(({ tier, RUNS, LAG, NOISE }) => {
      const S = DDD.debug.SAVE; Object.assign(S.stats, { dive_best: 30, swim_best: 30, bike_best: 30, runs: 9, swim_pts: 5 * 8 * 7 });
      Object.assign(S, { intro: true, told: { dive: true, swim: true, bike: true } });
      const out = [], died = {};
      for (let run = 0; run < RUNS; run++) {
        DDD.game.overlay = null; DDD.debug.startRun('swim', tier);
        const R = DDD.debug.R;
        if (R.diff !== tier) throw new Error('tier ' + R.diff);
        let held = false;
        const press = (on) => { if (on !== held) { held = on; DDD.input(on ? 'keydown' : 'keyup'); } };
        const hist = [], noise = new Map();
        press(true);
        for (let i = 0; i < 60 * 180 && R.phase !== 'bonk' && !DDD.game.overlay; i++) {
          const d = R.duck, o = R.junk.find((q) => !q.passed && q.x > d.x - 60);
          if (o && !noise.has(o)) noise.set(o, (Math.random() - 0.5) * NOISE);
          hist.push({ y: d.y, vy: d.vy, want: o ? o.lane + noise.get(o) : 0 });
          const h = hist[Math.max(0, hist.length - LAG)];
          if (R.phase === 'swim') press(h.y + h.vy * 0.12 > h.want + 6);
          DDD.debug.step(1 / 60);
        }
        press(false);
        if (R.phase === 'bonk') {
          const o = R.junk.find((q) => q.near <= 0), p = o ? o.parts.filter((p) => true).map((p) => p.name).join('+') : '?';
          died[p] = (died[p] || 0) + 1;
        }
        out.push(R.passed);
      }
      out.sort((a, b) => a - b);
      return { passed: out, median: out[Math.floor(out.length / 2)], mean: +(out.reduce((a, b) => a + b, 0) / out.length).toFixed(1), died };
    }, { tier, RUNS, LAG, NOISE });
    console.log('tier ' + tier + ': things passed ' + JSON.stringify(res.passed) + '  median ' + res.median + '  mean ' + res.mean + '  bonked on ' + JSON.stringify(res.died));
  }
  console.log(errors.length ? 'errors: ' + errors.join(' | ') : 'no errors');
  await browser.close(); srv.close();
})();

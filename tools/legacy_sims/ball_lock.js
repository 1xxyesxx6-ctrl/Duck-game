// does the duck get stuck bouncing on the beach ball? Drop him onto it with no sideways speed, and with a little
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = (process.env.DUCK_ROOT || path.resolve(__dirname, '../..'));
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
  const res = await page.evaluate(() => {
    const D = DDD, S = D.debug.SAVE, out = [];
    Object.assign(S, { intro: true, told: { dive: true } });
    for (const [vx, wind] of [[0, 0], [-30, 0], [40, 0], [0, 60]]) {
      D.game.overlay = null; D.debug.startRun('dive', 0);
      const R = D.debug.R, duck = D.games.find((g) => g.id === 'dive');
      D.debug.step(0.6);                                    // to 'aim'
      D.input('keydown'); D.debug.step(0.3); D.input('keyup'); D.debug.step(1 / 60);   // a jump: now flying
      R.wind = wind;
      R.ball = { x: 600, sq: 0, ph: 0 };
      // put him just over the ball, falling, with this sideways speed
      const d = R.duck; Object.assign(d, { x: 600, y: 300, vx: vx, vy: -200 });
      let t = 0, bounces = 0, wasUp = false;
      for (; t < 30 && R.phase === 'fly'; t += 1 / 60) {
        D.debug.step(1 / 60);
        if (d.vy > 0 && !wasUp) bounces++;
        wasUp = d.vy > 0;
      }
      out.push({ vx: vx, wind: wind, phase: R.phase, secs: +t.toFixed(1), bounces: bounces, x: Math.round(d.x), end: R.end });
    }
    return out;
  });
  console.log(res.map((r) => JSON.stringify(r)).join('\n'));
  console.log(errors.length ? 'errors: ' + errors.join(' | ') : 'no errors');
  await browser.close(); srv.close();
})();

// holds GO and never hops, on LEGEND: how long until a box or a tire ends it? (and if it does not, what is it doing)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = (process.env.DUCK_ROOT || path.resolve(__dirname, '../../..'));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png' };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
(async () => {
  await new Promise((r) => srv.listen(0, r));
  const browser = await chromium.launch(); const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.route(/crazygames/, (r) => r.abort());
  await page.goto('http://127.0.0.1:' + srv.address().port + '/index.html');
  await page.waitForFunction(() => window.DDD && DDD.game && DDD.game.started);
  const out = await page.evaluate((runs) => {
    const D = DDD, S = D.debug.SAVE; Object.assign(S, { intro: true, told: { dive: true, swim: true, bike: true } });
    S.stats.bike_pts = 280; const res = [];
    for (let n = 0; n < runs; n++) {
      D.debug.G.overlay = null; D.debug.startRun('bike', 4); D.input('keydown');
      const R = D.debug.R, hits = [];
      let t = 0, was = null;
      for (; t < 180 && D.game.overlay !== 'over'; t += 0.1) {
        D.debug.step(0.1);
        if (R.slowed && R.slowed !== was) hits.push(R.slowed + '@' + R.at);
        was = R.slowed;
      }
      res.push({ t: Math.round(t), end: D.game.overlay === 'over' ? R.end : 'going', roofs: R.passed, v: Math.round(R.bike.v), phase: R.phase, hits: hits.join(' ') });
      D.input('keyup');
      if (D.game.overlay !== 'over') D.debug.gameOver();
    }
    return res;
  }, +(process.argv[2] || 10));
  out.forEach((r) => console.log(JSON.stringify(r)));
  await browser.close(); srv.close();
})();

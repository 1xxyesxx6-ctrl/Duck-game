// the how-to pages of every game, and the stats page, at a desktop and a phone size
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = (process.env.DUCK_ROOT || path.resolve(__dirname, '../../..')), OUT = process.argv[2];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };
const srv = http.createServer((q, r) => {
  const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html'));
  if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(r);
});
(async () => {
  await new Promise((r) => srv.listen(0, r));
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch(), errors = [];
  for (const [w, h] of [[1280, 720], [390, 844]]) {
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route(/crazygames/, (r) => r.abort());
    await page.goto('http://127.0.0.1:' + srv.address().port + '/index.html');
    await page.waitForFunction(() => window.DDD && DDD.game && DDD.game.started, null, { timeout: 20000 });
    await page.evaluate(() => {
      const S = DDD.debug.SAVE;
      Object.assign(S.stats, { dive_best: 30, swim_best: 30, bike_best: 30, wrestle_best: 12, runs: 20, hoops: 7, golds: 3, tricks: 2, rings: 11, boxes: 14, pigeons: 5, slips: 9 });
      Object.assign(S, { intro: true, told: { dive: true, swim: true, bike: true, race: true, wrestle: true } });
      DDD.debug.setMode('train');
    });
    await page.waitForTimeout(400);
    await page.evaluate(() => DDD.debug.openOverlay('howto'));
    for (let i = 0; i < 5; i++) {
      await page.waitForTimeout(700);
      await page.screenshot({ path: `${OUT}/how${i}_${w}x${h}.png` });
      await page.evaluate(() => { const b = DDD.debug.overlays.howto.btns.find((x) => x.label === 'NEXT'); if (b) b.on(); });
    }
    await page.evaluate(() => { DDD.game.overlay = null; DDD.debug.setMode('stats'); });
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${OUT}/stats_${w}x${h}.png` });
    await page.close();
  }
  console.log(errors.length ? 'errors: ' + errors.join(' | ') : 'no errors');
  await browser.close(); srv.close();
})();

// the game-over panel in real time: the skill counting up, the level bar's gold flash, then the game's own label
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = (process.env.DUCK_ROOT || path.resolve(__dirname, '../../..')), OUT = process.argv[2] || path.join(require('os').tmpdir(), 'duck_flash');
fs.mkdirSync(OUT, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };
const srv = http.createServer((q, r) => {
  const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html'));
  if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(r);
}).listen(0);
(async () => {
  const browser = await chromium.launch(), errors = [];
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route(/crazygames/, (r) => r.abort());
  await page.goto('http://127.0.0.1:' + srv.address().port + '/index.html');
  await page.waitForFunction(() => window.DDD && DDD.game && DDD.game.started, null, { timeout: 20000 });
  await page.waitForTimeout(900);
  await page.evaluate(() => {
    const S = DDD.debug.SAVE;
    Object.assign(S.stats, { dive_best: 9, runs: 9, dive_pts: 5 * 9 * 8 - 10 });
    Object.assign(S, { intro: true, told: { dive: true } });
    DDD.debug.startRun('dive', 2); DDD.debug.R.score = 7; DDD.debug.gameOver();
  });
  const t0 = Date.now(), seen = [];
  for (const at of [400, 700, 1000, 1400, 2200]) {
    await page.waitForTimeout(Math.max(0, at - (Date.now() - t0)));
    const st = await page.evaluate(() => ({ ovT: +DDD.game.ovT.toFixed(2), flash: +(DDD.t - DDD.debug.overlays.over.flash).toFixed(2) }));
    await page.screenshot({ path: `${OUT}/over_${at}.png`, clip: { x: 0, y: 150, width: 390, height: 360 } });
    seen.push(at + ' ms: ' + JSON.stringify(st));
  }
  console.log(seen.join('\n') + '\n' + (errors.length ? 'errors: ' + errors.join(' | ') : 'no errors'));
  await browser.close(); srv.close();
})();

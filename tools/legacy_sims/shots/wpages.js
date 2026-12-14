// screenshots of the shell's pages with a save that has wrestled: shop (mask), stats (wrestle rows), how-to (wrestle)
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = (process.env.DUCK_ROOT || path.resolve(__dirname, '../../..')), OUT = process.argv[2], SIZES = [[1280, 720], [390, 844]];
if (!OUT) throw new Error('usage: node ' + path.basename(__filename) + ' OUTDIR');
fs.mkdirSync(OUT, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };
const srv = http.createServer((q, r) => {
  const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html'));
  if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(0, async () => {
  const base = 'http://127.0.0.1:' + srv.address().port, browser = await chromium.launch(), errors = [];
  for (const [w, h] of SIZES) {
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route(/crazygames/, (r) => r.abort());
    await page.goto(base + '/index.html');
    await page.waitForFunction(() => window.DDD && DDD.game && DDD.game.started, null, { timeout: 20000 });
    await page.evaluate(() => { const S = DDD.debug.SAVE; Object.assign(S.stats, { dive_best: 5, swim_best: 6, bike_best: 4, runs: 9, race_wins: 1, race_crashes: 3, race_best: 27, race_pts: 40, wrestle_best: 24, wrestle_pts: 60, ringouts: 25, blocks: 70, flawless: 12, shoves: 66 });
      Object.assign(S, { intro: true, told: { dive: true, swim: true, bike: true, race: true, race_end: true, wrestle: true } }); S.own.push('mask'); });
    for (const [mode, arg] of [['shop'], ['stats']]) { if (mode === 'shop') await page.evaluate(() => { DDD.debug.pages.shop.tab = 'face'; });
      await page.evaluate((m) => DDD.debug.setMode(m), mode); await page.waitForTimeout(900);
      await page.screenshot({ path: path.join(OUT, `${mode}_${w}x${h}.png`) });
    }
    // the race's how-to card: open a run, then the overlay
    await page.evaluate(() => { DDD.debug.startRun('wrestle'); DDD.debug.overlays.howto.i = 3; DDD.debug.openOverlay('howto'); }); await page.waitForTimeout(900);
    await page.screenshot({ path: path.join(OUT, `howto_${w}x${h}.png`) });
    await page.close();
  }
  console.log(errors.length ? 'ERRORS ' + errors.join(' | ') : 'no page errors');
  await browser.close(); srv.close();
});

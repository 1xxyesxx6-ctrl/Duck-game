// usage: node shots.js OUTDIR SIZES(1280x720,390x844) 'name::js to run in page;;name2::js...'  (waits 900 ms after each step)
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = process.env.DUCK_ROOT || path.resolve(__dirname, '../../..'), OUT = process.argv[2];
if (!OUT) throw new Error('usage: node ' + path.basename(__filename) + ' OUTDIR');
fs.mkdirSync(OUT, { recursive: true });
const SIZES = (process.argv[3] || '1280x720,390x844').split(',').map((s) => s.split('x').map(Number));
const STEPS = (process.argv[4] || 'home::0').split(';;').map((s) => s.split('::'));
const PRE = process.env.PRE || '';   // js run once after boot (e.g. a save)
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
    page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
    await page.route(/crazygames|jsdelivr/, (r) => r.abort());
    await page.goto(base + '/index.html' + (process.env.QS || ''));
    await page.waitForFunction(() => window.DDD && DDD.game && DDD.game.started, null, { timeout: 20000 });
    if (PRE) await page.evaluate(PRE);
    for (const [name, js] of STEPS) {
      await page.evaluate(js); await page.waitForTimeout(+(process.env.WAIT || 900));
      await page.screenshot({ path: path.join(OUT, `${name}_${w}x${h}.png`) });
    }
    await page.close();
  }
  console.log(errors.length ? 'ERRORS ' + errors.filter((e) => !/crazygames|ERR_FAILED/.test(e)).join(' | ') : 'no page errors');
  await browser.close(); srv.close();
});

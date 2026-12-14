// race day: the swim leg must get only the old junk (no fish, jellies, anchors, vents or rings), however far it goes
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
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route(/crazygames/, (r) => r.abort());
  await page.goto('http://127.0.0.1:' + srv.address().port + '/index.html');
  await page.waitForFunction(() => window.DDD && DDD.game && DDD.game.started, null, { timeout: 20000 });
  const out = await page.evaluate(() => {
    const S = DDD.debug.SAVE; Object.assign(S.stats, { dive_best: 30, swim_best: 30, bike_best: 30, wrestle_best: 30, runs: 9 });
    Object.assign(S, { intro: true, told: { dive: true, swim: true, bike: true, race: true } });
    DDD.debug.startRun('race');
    const R = DDD.debug.R, swim = DDD.games.find((g) => g.id === 'swim').test, names = {};
    for (let i = 0; i < 120; i++) swim.spawn();                // well past where the stretches would start
    for (const o of R.junk) for (const p of o.parts) names[p.name] = (names[p.name] || 0) + 1;
    return { race: R.race, made: R.made, names, rings: R.junk.filter((o) => o.ring).length, vents: R.vents.length, banners: R.junk.filter((o) => o.banner).length };
  });
  console.log(JSON.stringify(out));
  const ok = out.race === true && !out.names.fish && !out.names.jelly && !out.names.anchor && !out.rings && !out.vents && !out.banners && !errors.length;
  // and outside the race the same spawns bring them
  const lesson = await page.evaluate(() => {
    DDD.game.overlay = null; DDD.debug.startRun('swim');
    const R = DDD.debug.R, swim = DDD.games.find((g) => g.id === 'swim').test, names = {};
    for (let i = 0; i < 120; i++) swim.spawn();
    for (const o of R.junk) for (const p of o.parts) names[p.name] = (names[p.name] || 0) + 1;
    return { race: !!R.race, names, rings: R.junk.filter((o) => o.ring).length, vents: R.vents.length, banners: R.junk.filter((o) => o.banner).map((o) => o.banner) };
  });
  console.log(JSON.stringify(lesson));
  const ok2 = !lesson.race && lesson.names.fish && lesson.names.jelly && lesson.names.anchor && lesson.rings && lesson.vents && lesson.banners.length === 5;
  console.log(ok && ok2 ? 'PASS' : 'FAIL', errors);
  await browser.close(); srv.close();
})();

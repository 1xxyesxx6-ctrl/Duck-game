// Forces the moments the robot players rarely meet, and checks what happens:
// dive: a gull in the way, a bounce off the ball, a trick shot; wrestle: a grab while dug in, a grab dodged.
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
let fails = 0;
const check = (name, ok, info) => { if (!ok) fails++; console.log((ok ? '  ok   ' : '  FAIL ') + name + (info !== undefined ? '  ' + JSON.stringify(info) : '')); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  await new Promise((r) => srv.listen(0, r));
  const BASE = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/crazygames|ERR_|Failed to load resource/i.test(m.text())) errors.push('console: ' + m.text()); });
  await page.route(/crazygames/, (r) => r.abort());
  await page.goto(BASE + '/index.html');
  await page.waitForFunction(() => window.DDD && DDD.game && DDD.game.started, null, { timeout: 20000 });
  await page.evaluate(() => { const S = DDD.debug.SAVE; Object.assign(S.stats, { dive_best: 5, swim_best: 6, bike_best: 4, runs: 3 }); Object.assign(S, { intro: true, told: { dive: true, swim: true, bike: true } }); });

  // ---- dive
  await page.evaluate(() => DDD.debug.startRun('dive'));
  await page.waitForFunction(() => DDD.debug.R.phase === 'aim', null, { timeout: 5000 });
  const g = await page.evaluate(async () => {
    const R = DDD.debug.R, S = DDD.debug.SAVE.stats, g0 = S.gulls || 0;
    Object.assign(R, { phase: 'fly', hoop: null, ball: null, gold: null, bounced: false, picks: [] });
    Object.assign(R.duck, { x: 400, y: 520, vx: 260, vy: 0, vis: true, rim: false });
    R.gulls = [{ x: 430, y: 520, dir: 1, sp: 0, ph: 0, hit: false, vx: 0, vy: 0, rot: 0 }];
    await new Promise((r) => setTimeout(r, 120));
    return { gulls: (S.gulls || 0) - g0, hit: R.gulls[0].hit, vx: R.duck.vx, phase: R.phase };
  });
  check('dive: a gull in the way knocks him back', g.gulls === 1 && g.hit && g.vx < 0, g);
  await page.waitForFunction(() => DDD.debug.R.phase === 'aim' || DDD.game.overlay, null, { timeout: 15000 });
  if (await page.evaluate(() => DDD.game.overlay)) {        // a miss ended the run: start another
    await page.evaluate(() => { DDD.game.overlay = null; DDD.debug.startRun('dive'); });
    await page.waitForFunction(() => DDD.debug.R.phase === 'aim', null, { timeout: 5000 });
  }
  const b = await page.evaluate(async () => {
    const R = DDD.debug.R;
    Object.assign(R, { phase: 'fly', hoop: null, gulls: [], gold: null, bounced: false, picks: [], ball: { x: 520, sq: 0, ph: 0 } });
    Object.assign(R.duck, { x: 520, y: 178, vx: 0, vy: -320, vis: true, rim: false });
    for (let i = 0; i < 30 && !R.bounced; i++) await new Promise((r) => setTimeout(r, 10));
    return { bounced: R.bounced, vy: Math.round(R.duck.vy), sq: R.ball.sq > 0 };
  });
  check('dive: coming down on the ball bounces him up', b.bounced && b.vy > 300, b);
  const t = await page.evaluate(async () => {
    const R = DDD.debug.R, S = DDD.debug.SAVE.stats, k0 = S.tricks || 0, s0 = R.score;
    Object.assign(R, { phase: 'fly', ball: null, bounced: true, streak: 0 });
    Object.assign(R.duck, { x: R.ring.x, y: 150, vx: 0, vy: -300, vis: true, rim: false });
    for (let i = 0; i < 60 && R.phase === 'fly'; i++) await new Promise((r) => setTimeout(r, 20));
    return { tricks: (S.tricks || 0) - k0, pts: R.score - s0, phase: R.phase };
  });
  check('dive: a dunk after the bounce is a trick shot (perfect 2 + trick 2)', t.tricks === 1 && t.pts === 4 && t.phase === 'dunk', t);
  await page.waitForTimeout(1500);
  const after = await page.evaluate(() => ({ bounced: DDD.debug.R.bounced, phase: DDD.debug.R.phase }));
  check('dive: the next dive starts without the bounce', after.bounced === false, after);

  // ---- wrestle
  await page.evaluate(() => { DDD.game.overlay = null; DDD.debug.startRun('wrestle'); });
  await page.waitForFunction(() => DDD.debug.R.phase === 'ready' || DDD.debug.R.phase === 'fight', null, { timeout: 8000 });
  const W = () => DDD.games.find((x) => x.id === 'wrestle').test;
  const thrown = await page.evaluate(async () => {
    const T = DDD.games.find((x) => x.id === 'wrestle').test, R = DDD.debug.R;
    DDD.input('down', 5, 5);                                 // a hold off the buttons: the fight starts, we dig in
    await new Promise((r) => setTimeout(r, 60));
    const line0 = R.line;
    Object.assign(T.him, { state: 'gwind', t: 0, move: 'grab', second: false, feint: false });
    const seen = [];
    for (let i = 0; i < 80; i++) { await new Promise((r) => setTimeout(r, 15)); seen.push(T.me.state); if (T.me.state === 'thrown') break; }
    const out = { me: T.me.state, braced: seen.includes('brace'), line: +(R.line - line0).toFixed(2) };
    DDD.input('up', 5, 5);
    return out;
  });
  check('wrestle: dug in when he grabs, we are thrown back', thrown.me === 'thrown' && thrown.line < -0.3, thrown);
  await page.waitForFunction(() => { const T = DDD.games.find((x) => x.id === 'wrestle').test; return T.me.state === 'stand' && T.him.state === 'idle'; }, null, { timeout: 8000 });
  const dodge = await page.evaluate(async () => {
    const T = DDD.games.find((x) => x.id === 'wrestle').test, S = DDD.debug.SAVE.stats, s0 = S.slips || 0;
    Object.assign(T.him, { state: 'gwind', t: 0, move: 'grab', second: false, feint: false });
    for (let i = 0; i < 80 && T.him.state !== 'stun'; i++) await new Promise((r) => setTimeout(r, 15));
    return { him: T.him.state, whiff: T.him.whiff, slips: (S.slips || 0) - s0 };
  });
  check('wrestle: not holding when he grabs, he grabs air and is dizzy', dodge.him === 'stun' && dodge.whiff && dodge.slips === 1, dodge);
  check('no errors in the page', !errors.length, errors);
  await browser.close(); srv.close();
  console.log(fails ? fails + ' FAILED' : 'all passed');
  process.exit(fails ? 1 : 0);
})();

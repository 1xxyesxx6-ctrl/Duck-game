// Checks the difficulty tiers, the skill gain and what ends each run, in a headless browser. Usage: node probe_tiers.js OUTDIR
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = (process.env.DUCK_ROOT || path.resolve(__dirname, '../..')), OUT = process.argv[2] || path.join(require('os').tmpdir(), 'duck_tiers');
fs.mkdirSync(OUT, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };
const srv = http.createServer((q, r) => {
  const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html'));
  if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(r);
}).listen(0);
let fails = 0;
const check = (name, ok, info) => { console.log((ok ? '  ok   ' : '  FAIL ') + name + (ok ? '' : '  ' + JSON.stringify(info))); if (!ok) fails++; };

async function open(browser, w, h) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/crazygames|ERR_|Failed to load resource/i.test(m.text())) errors.push('console: ' + m.text()); });
  await page.route(/crazygames/, (r) => r.abort());
  await page.goto('http://127.0.0.1:' + srv.address().port + '/index.html?stats=log');
  await page.waitForFunction(() => window.DDD && DDD.game && DDD.game.started, null, { timeout: 20000 });
  await page.waitForTimeout(900);                          // the loading screen fades out
  await page.evaluate(() => {
    const S = DDD.debug.SAVE, pts = (lv) => 5 * lv * (lv - 1);
    Object.assign(S.stats, { dive_best: 9, swim_best: 12, bike_best: 6, wrestle_best: 4, race_best: 20, runs: 9,
      dive_pts: pts(9) - 10, swim_pts: pts(4), bike_pts: pts(2) + 4, wrestle_pts: 0, race_pts: pts(6) });
    Object.assign(S, { intro: true, told: { dive: true, swim: true, bike: true, wrestle: true, race: true } });
    window.__ev = (n) => DDD.track.log.filter((e) => e.e === n).map((e) => e.p);
  });
  return { page, errors };
}

(async () => {
  const browser = await chromium.launch();
  for (const [w, h] of [[1280, 720], [390, 844]]) {
    console.log(`--- ${w}x${h}`);
    const { page, errors } = await open(browser, w, h);
    const tag = `${w}x${h}`;
    // the training page, then the DIVE card: its tiers, LV 8 opens all five
    await page.evaluate(() => { DDD.debug.setMode('train'); DDD.debug.step(0.6); });
    await page.screenshot({ path: `${OUT}/train_${tag}.png` });
    const t1 = await page.evaluate(() => {
      const card = DDD.debug.pages.train.btns.find((b) => b.item && b.item.id === 'dive');
      card.on(); DDD.debug.step(0.5);
      return { ov: DDD.game.overlay, n: DDD.debug.overlays.tiers.btns.length };
    });
    check('a learned game opens its tiers', t1.ov === 'tiers' && t1.n === 6, t1);
    await page.screenshot({ path: `${OUT}/tiers_dive_${tag}.png` });
    // BIKE at LV 2: two open; a shut one refuses
    const t2 = await page.evaluate(() => {
      DDD.debug.G.overlay = null;
      DDD.debug.pages.train.btns.find((b) => b.item && b.item.id === 'bike').on(); DDD.debug.step(0.5);
      const P = DDD.debug.overlays.tiers;
      P.btns[2].on(); DDD.debug.step(0.1);
      return { ov: DDD.game.overlay, mode: DDD.game.mode, toast: DDD.game.toast && DDD.game.toast.text };
    });
    check('a shut tier says what opens it', t2.ov === 'tiers' && t2.mode === 'train' && t2.toast === 'REACH LV 4 IN BIKE', t2);
    await page.screenshot({ path: `${OUT}/tiers_bike_${tag}.png` });
    // a game not learned yet starts at once, on NORMAL
    const t3 = await page.evaluate(() => {
      DDD.debug.G.overlay = null; delete DDD.debug.SAVE.told.wrestle;
      DDD.debug.pages.train.btns.find((b) => b.item && b.item.id === 'wrestle').on(); DDD.debug.step(0.1);
      const out = { mode: DDD.game.mode, ov: DDD.game.overlay, diff: DDD.debug.R.diff };
      DDD.debug.SAVE.told.wrestle = true; DDD.debug.setMode('train');
      return out;
    });
    check('a lesson starts at once, on NORMAL', t3.mode === 'play' && !t3.ov && t3.diff === 0, t3);

    // DIVE on EXPERT: the coach says it, it starts further on, 7 points train 21
    const t4 = await page.evaluate(() => {
      DDD.debug.pages.train.btns.find((b) => b.item && b.item.id === 'dive').on(); DDD.debug.step(0.3);
      DDD.debug.overlays.tiers.btns[2].on(); DDD.debug.step(0.4);
      const R = DDD.debug.R, S = DDD.debug.SAVE, pts0 = S.stats.dive_pts;
      const out = { mode: DDD.game.mode, diff: R.diff, saved: S.diff.dive, say: DDD.debug.coach.say, pspeed: R.pspeed, sc: +R.ring.sc.toFixed(3), amp: R.ring.amp };
      R.score = 7; DDD.debug.gameOver();
      Object.assign(out, { gain: S.stats.dive_pts - pts0, skill: R.skill, news: R.news.slice(), xp0: R.xp0, xp1: R.xp1 });
      return out;
    });
    check('EXPERT picked and kept', t4.mode === 'play' && t4.diff === 2 && t4.saved === 2, t4);
    check('the coach says what it is worth', t4.say === 'EXPERT: x3 SKILL!|' + t4.say.split('|')[1] && /SHOW ME|NO MERCY|MAKE IT COUNT/.test(t4.say), t4.say);
    check('it starts further on: a faster power bar, a smaller, moving ring', t4.pspeed > 0.8 && t4.sc < 0.9 && t4.amp > 0, t4);
    check('7 points on x3 train 21', t4.gain === 21 && t4.skill === 21, t4);
    check('LV 8 to 9: news', t4.news.indexOf('LEVEL UP!') >= 0 && t4.xp1 > 9 && t4.xp0 < 9, t4);
    // a tier opens: BIKE from LV 3 to 4 opens EXPERT
    const t6 = await page.evaluate(() => {
      const S = DDD.debug.SAVE; S.stats.bike_pts = 58; DDD.debug.G.overlay = null;
      DDD.debug.startRun('bike', 1); DDD.debug.R.score = 3; DDD.debug.gameOver();
      return { news: DDD.debug.R.news.slice(), pts: S.stats.bike_pts };
    });
    check('a tier that opens is news', t6.news.indexOf('EXPERT UNLOCKED!') >= 0 && t6.pts === 64, t6);
    await page.evaluate(() => { DDD.debug.G.overlay = null; DDD.debug.startRun('dive', 2); DDD.debug.R.score = 7; DDD.debug.SAVE.stats.dive_pts = 5 * 9 * 8 - 10; DDD.debug.R.xp0 = 8 + (5 * 9 * 8 - 10 - 280) / 80; DDD.debug.gameOver(); });
    for (const [k, at] of [['a', 0.15], ['b', 0.55], ['c', 0.95], ['d', 2.2]]) {
      await page.evaluate((t) => { DDD.debug.G.ovT = t - 1 / 60; DDD.debug.step(1 / 60); }, at);
      await page.screenshot({ path: `${OUT}/over_dive_${tag}_${k}.png` });
    }
    // AGAIN keeps EXPERT
    const t5 = await page.evaluate(() => { DDD.debug.G.overlay = null; DDD.debug.startRun(); return DDD.debug.R.diff; });
    check('AGAIN keeps the tier', t5 === 2, t5);
    const ev = await page.evaluate(() => ({ start: __ev('run_start').slice(-1)[0], end: __ev('run_end').slice(-1)[0], screens: __ev('screen').map((s) => s.name) }));
    check('run_start says the tier', ev.start && ev.start.diff === 2, ev.start);
    check('run_end says the tier, the skill and what ended it', ev.end && ev.end.diff === 2 && ev.end.skill === 21 && 'end' in ev.end === false, ev.end);
    check('screen: tiers', ev.screens.indexOf('tiers') >= 0, ev.screens);

    // what ends a run, game by game, with nobody playing well
    const ends = await page.evaluate(() => {
      const D = DDD, out = {};
      const run = (id, tier, play, secs) => {
        D.debug.G.overlay = null; D.debug.startRun(id, tier);
        for (let i = 0; i < secs * 10 && D.game.overlay !== 'over'; i++) { play(i); D.debug.step(0.1); }
        const e = D.track.log.filter((x) => x.e === 'run_end').slice(-1)[0];
        return D.game.overlay === 'over' ? { end: D.debug.R.end, foe: D.debug.R.foe, ev: e && e.p.end, evfoe: e && e.p.foe, diff: e && e.p.diff } : 'still going';
      };
      out.swim = run('swim', 0, (i) => { if (i === 0) { D.input('keydown'); D.input('keyup'); } }, 40);
      out.swim3 = run('swim', 1, (i) => { if (i === 0) { D.input('keydown'); } }, 40);
      out.bike = run('bike', 0, (i) => { if (i === 0) { D.input('keydown'); D.input('keyup'); } }, 40);
      out.bike2 = run('bike', 1, (i) => { if (i === 0) D.input('keydown'); }, 60);
      out.dive = run('dive', 0, (i) => { if (i === 8) D.input('keydown'); if (i === 9) D.input('keyup'); }, 20);
      out.dive4 = run('dive', 4, (i) => { if (i === 8) D.input('keydown'); if (i === 20) D.input('keyup'); }, 20);
      out.wrestle = run('wrestle', 0, (i) => { if (i === 0) D.input('keydown'); }, 60);
      out.wrestle2 = run('wrestle', 0, (i) => { if (i === 0) { D.input('keydown'); D.input('keyup'); } }, 90);
      return out;
    });
    console.log('  ends: ' + JSON.stringify(ends));
    const okEnd = (r, list) => r !== 'still going' && list.indexOf(r.end) >= 0 && r.ev === r.end;
    check('swim: a part of the junk ends it', okEnd(ends.swim, ['crate', 'pipe', 'tyre', 'bag', 'fish', 'jelly', 'anchor']) && okEnd(ends.swim3, ['crate', 'pipe', 'tyre', 'bag', 'fish', 'jelly', 'anchor']), [ends.swim, ends.swim3]);
    check('bike: a gap or a landing ends it', okEnd(ends.bike, ['gap', 'noramp', 'box', 'landing', 'pigeon']) && okEnd(ends.bike2, ['gap', 'noramp', 'box', 'landing', 'pigeon']), [ends.bike, ends.bike2]);
    check('dive: short or long', okEnd(ends.dive, ['short', 'long', 'rim', 'gull', 'ball']) && okEnd(ends.dive4, ['short', 'long', 'rim', 'gull', 'ball']), [ends.dive, ends.dive4]);
    check('wrestle: the move and the rival', okEnd(ends.wrestle, ['lean', 'charge', 'double', 'slam', 'grab', 'trick', 'bounce']) && ends.wrestle.foe === 'plain' && ends.wrestle.evfoe === 'plain' &&
      okEnd(ends.wrestle2, ['lean', 'charge', 'double', 'slam', 'grab', 'trick', 'bounce']), [ends.wrestle, ends.wrestle2]);

    // each game's numbers on each tier, at the start of a run
    const nums = await page.evaluate(() => {
      const D = DDD, out = {}, S = D.debug.SAVE;
      S.stats.swim_pts = S.stats.bike_pts = S.stats.wrestle_pts = 5 * 8 * 7;
      for (let t = 0; t < 5; t++) {
        D.debug.G.overlay = null;
        D.debug.startRun('dive', t); const R = D.debug.R;
        const d = { sc: +R.ring.sc.toFixed(2), amp: R.ring.amp, spd: +R.ring.spd.toFixed(2), ps: +R.pspeed.toFixed(2) };
        D.debug.startRun('swim', t);
        const sw = D.debug.R.junk.slice(0, 6).map((o) => o.parts.map((p) => p.name).join('+')).join(' ');
        const gaps = D.debug.R.junk.slice(0, 6).map((o, i, a) => i ? Math.round(o.x - a[i - 1].x) : 0).slice(1).join(',');
        D.debug.startRun('bike', t);
        const rf = D.debug.R.roofs.slice(1, 6).map((r, i) => Math.round(r.x0 - D.debug.R.roofs[i].x1) + (r.boxes.length ? 'b' : '') + (r.gull ? 'g' : '') + (r.ramp < 0 ? 'f' : '')).join(',');
        D.debug.startRun('wrestle', t);
        const T = D.games.find((g) => g.id === 'wrestle').test.T;
        out[t] = { dive: d, swim: sw + ' | gaps ' + gaps, bike: rf, wr: { wind: +T.wind(0).toFixed(2), stun: +T.stun(0).toFixed(2), feint: +T.feint(0).toFixed(2) } };
      }
      return out;
    });
    for (const t in nums) console.log(`  tier ${t}: ` + JSON.stringify(nums[t]));
    await page.evaluate(() => { DDD.debug.G.overlay = null; DDD.debug.setMode('train'); DDD.debug.step(0.6); });
    await page.screenshot({ path: `${OUT}/train_after_${tag}.png` });
    check('no errors in the page', errors.length === 0, errors);
    await page.close();
  }
  await browser.close(); srv.close();
  console.log(fails ? 'FAIL ' + fails : 'PASS');
  process.exit(fails ? 1 : 0);
})();

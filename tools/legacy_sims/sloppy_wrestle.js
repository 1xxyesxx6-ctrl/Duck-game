// a robot wrestler with a person's reaction time (REACT_MIN..REACT_MAX s), on each difficulty, in game time (fixed 60 fps
// steps, so many runs are quick). Its ways are play_test.js's: dig in when he rears up, let go when he goes for a grab,
// let go while he is dizzy. Usage: node sloppy_wrestle.js RUNS REACT_MIN REACT_MAX [TIERS]
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = process.env.DUCK_ROOT || path.resolve(__dirname, '../..'), RUNS = +(process.argv[2] || 20);
const RMIN = +(process.argv[3] || 0.22), RMAX = +(process.argv[4] || 0.42), TIERS = (process.argv[5] || '0,1,2,3,4').split(',').map(Number);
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
  for (const tier of TIERS) {
    const res = await page.evaluate(({ tier, RUNS, RMIN, RMAX }) => {
      const D = DDD, S = D.debug.SAVE, him = D.games.find((g) => g.id === 'wrestle').test.him;
      Object.assign(S.stats, { wrestle_best: 30, runs: 9, wrestle_pts: 5 * 8 * 7, race_wins: 1 });
      Object.assign(S, { intro: true, told: Object.assign(S.told, { wrestle: true }) });
      const outs = [], scores = [], ends = {}, foes = {};
      let capped = 0;
      for (let run = 0; run < RUNS; run++) {
        D.game.overlay = null; D.debug.startRun('wrestle', tier);
        const R = D.debug.R;
        if (R.diff !== tier) throw new Error('tier ' + R.diff + ' not ' + tier);
        let held = false, seen = '', since = 0, react = 0.2, wait = 0;
        const press = (on) => { if (on !== held) { held = on; D.input(on ? 'keydown' : 'keyup'); } };
        const dt = 1 / 60;
        let i = 0;
        for (; i < 60 * 300 && !D.game.overlay; i++) {
          const key = R.phase + ':' + him.state;
          if (key !== seen) { seen = key; since = 0; react = RMIN + Math.random() * (RMAX - RMIN); wait = 0.03 + Math.random() * 0.3; }
          since += dt;
          if (D.game.mode !== 'play') press(false);
          else if (R.phase === 'ready') press(since > 1.5 && !held);
          else if (R.phase !== 'fight') press(false);
          else if (since >= react) {
            const s = him.state;
            if (s === 'wind' || s === 'lunge' || s === 'recoil') press(true);
            else if (s === 'gwind' || s === 'glunge') press(false);
            else if (s === 'stun') press(since < react + wait);
            else press(false);
          }
          D.debug.step(dt);
        }
        press(false);
        if (!D.game.overlay) capped++;
        outs.push(R.beaten || 0); scores.push(R.score);
        const why = D.game.overlay ? (R.end || '?') : 'STILL_GOING';
        ends[why] = (ends[why] || 0) + 1;
        if (R.foe) foes[R.foe] = (foes[R.foe] || 0) + 1;
      }
      const med = (a) => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)], mean = (a) => +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(1);
      return { outs: outs.slice().sort((a, b) => a - b), medOut: med(outs), meanOut: mean(outs), medScore: med(scores), meanScore: mean(scores),
        zero: outs.filter((n) => n === 0).length, capped: capped, ends: ends, foes: foes };
    }, { tier, RUNS, RMIN, RMAX });
    console.log('tier ' + tier + ': rivals out median ' + res.medOut + '  mean ' + res.meanOut + '  score median ' + res.medScore + '  mean ' + res.meanScore +
      '  runs with 0 out: ' + res.zero + '/' + RUNS + (res.capped ? '  still going at 300 s: ' + res.capped : '') + '  outs ' + JSON.stringify(res.outs) +
      '  ended by ' + JSON.stringify(res.ends) + '  rival ' + JSON.stringify(res.foes));
  }
  console.log(errors.length ? 'errors: ' + errors.join(' | ') : 'no errors');
  await browser.close(); srv.close();
})();

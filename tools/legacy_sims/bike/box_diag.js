// plays the bike lesson fast (D.debug.step) with the robot's ways, many runs, and reports stalls and what ended each run
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = (process.env.DUCK_ROOT || path.resolve(__dirname, '../../..'));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png' };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
const src = fs.readFileSync(ROOT + '/tools/play_test.js', 'utf8');
const BIKE_THINK = src.slice(src.indexOf('const BIKE_THINK = `') + 'const BIKE_THINK = `'.length, src.indexOf('}`;', src.indexOf('const BIKE_THINK')) + 1);
const RUNS = +(process.argv[2] || 20), TIER = +(process.argv[3] || 0), FLIP = +(process.argv[4] || 0.3), ERR = +(process.argv[5] || 0.12);
(async () => {
  await new Promise((r) => srv.listen(0, r));
  const browser = await chromium.launch(); const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.route(/crazygames/, (r) => r.abort());
  await page.goto('http://127.0.0.1:' + srv.address().port + '/index.html');
  await page.waitForFunction(() => window.DDD && DDD.game && DDD.game.started);
  const out = await page.evaluate(([think, runs, tier, flip, err, big, miss]) => {
    const D = DDD, S = D.debug.SAVE; Object.assign(S, { intro: true, told: { dive: true, swim: true, bike: true } });
    const lv = D.TIERS[tier].lv; S.stats.bike_pts = 5 * lv * (lv - 1); S.diff.bike = tier;
    window.__botFlip = flip; window.__botHopErr = err; window.__botBig = big; window.__botMiss = miss;
    const bikeThink = eval(think), res = [], lips = [], smashes = [], hits = { box: 0, tire: 0, survived: 0, rescued: 0 };
    for (let n = 0; n < runs; n++) {
      D.debug.G.overlay = null; D.debug.startRun('bike', tier);
      const R = D.debug.R, st = {}; let held = false, lastX = -1e9, still = 0, t = 0, stall = null, wasOn = true, off = null;
      const press = (on) => { if (on !== held) { held = on; D.input(on ? 'keydown' : 'keyup'); } };
      let lastHop = null;
      const hop = () => {
        const b = R.bike, r = b.on;
        if (r) { const n = R.roofs.find((o) => o.i === r.i + 1), t = r.tyre;
          lastHop = { dx: Math.round(b.mid - r.x1), len: r.ramp >= 0 ? D.A.meta.bike.ramps[r.ramp][0] : 0, v: Math.round(b.v), need: n && Math.round(n.need),
            gap: n && Math.round(n.x0 - r.x1), rise: n && Math.round(n.y - r.y), ramp: r.ramp,
            box: r.boxes.filter((o) => !o.hit && !o.over && o.x > b.x).map((o) => Math.round(o.x - r.x1)),
            tyre: t && t.go && !t.fall && !t.hit && !t.over ? Math.round(t.x - r.x1) : null }; }
        D.input('keydown', 'ArrowUp'); D.input('keyup', 'ArrowUp'); };
      for (; t < 240 && D.game.overlay !== 'over'; t += 1 / 30) {
        bikeThink(D, R, press, hop, st);
        D.debug.step(1 / 30);
        const bb = R.bike;
        if (wasOn && !bb.on && R.phase === 'ride') { const from = R.roofs.find((o) => o.i === R.at); off = { v: Math.round(Math.hypot(bb.vx, bb.vy)), hop: bb.since < 0.1, roof: R.at, ramp: from && from.ramp, slowed: R.slowed, last: bb.since < 0.1 ? lastHop : null }; }
        if (bb.on && R.phase === 'ride' && !wasOn && off) off.landed = true;
        if (bb.on && !st.wasOnD) { st.landT = t; st.landX = bb.mid; st.landAt = bb.mid - bb.on.x0; st.hopped = false; }
        if (!bb.on && bb.since < 0.05) st.hopped = true;
        st.wasOnD = !!bb.on;
        const nb = D.debug.SAVE.stats.boxes || 0;
        if (st.nb !== undefined && nb > st.nb) smashes.push({ after: +(t - st.landT).toFixed(2), from: Math.round(bb.mid - st.landX), landAt: Math.round(st.landAt), on: !!bb.on, hopped: st.hopped, v: Math.round(bb.on ? bb.v : bb.vx) });
        st.nb = nb;
        if (R.slowed && R.slowed !== st.lastSlowed) { hits[R.slowed]++; st.slowAt = R.at; }
        st.lastSlowed = R.slowed;
        if (st.slowAt !== undefined && R.at > st.slowAt && R.phase === 'ride') { hits.survived++; if (off && off.hop) hits.rescued++; st.slowAt = undefined; }
        if (wasOn && !bb.on && R.phase === 'ride' && bb.since > 1 && bb.ramp) { const n = R.roofs.find((o) => o.i === R.at + 1); lips.push([bb.launch, n ? n.need : 0]); }
        wasOn = !!bb.on;
        if (bb.flip > 0 && off) off.flip = true;
        const x = R.bike.x;
        if (Math.abs(x - lastX) < 1) still += 1 / 30; else still = 0;
        lastX = x;
        if (still > 4 && !stall) { const b = R.bike, r = b.on; stall = { t: +t.toFixed(1), phase: R.phase, x: +b.x.toFixed(0), v: b.v, on: r ? r.i : null, held: held, mid: b.mid, x1: r && r.x1, edges: r && r.edges, ramp: r && r.ramp, flip: b.flip, air: b.air }; break; }
      }
      press(false);
      res.push({ score: R.score, end: D.game.overlay === 'over' ? R.end : 'going', roofs: R.passed, secs: +t.toFixed(0), stall: stall, off: off });
      if (D.game.overlay !== 'over') D.debug.gameOver();
    }
    return { res: res, lips: lips, hits: hits, smashes: smashes };
  }, [BIKE_THINK, RUNS, TIER, FLIP, ERR, +(process.env.BIG || 0.3), +(process.env.MISS || 0)]);
  const lips = out.lips; const out2 = out.res; console.log('slowed by', JSON.stringify(out.hits)); (out.smashes || []).forEach((m) => console.log('smash', JSON.stringify(m))); const ends = {}; out2.forEach((r) => { ends[r.end] = (ends[r.end] || 0) + 1; });
  const sc = out2.map((r) => r.score).sort((a, b) => a - b);
  console.log('tier', TIER, 'runs', RUNS, 'ends', JSON.stringify(ends), 'scores median', sc[Math.floor(sc.length / 2)], 'all', sc.join(','));
  out2.filter((r) => r.stall).forEach((r) => console.log('STALL', JSON.stringify(r.stall)));
  if (process.env.WHY) out2.filter((r) => r.end === process.env.WHY).forEach((r) => console.log(r.end, JSON.stringify(r.off)));
  const short = lips.filter(([v, need]) => v < need).length, ratio = lips.map(([v, need]) => v / need).sort((a, b) => a - b);
  console.log('lip takeoffs', lips.length, 'below need', short, 'lowest v/need', ratio.slice(0, 5).map((x) => x.toFixed(2)).join(','));
  await browser.close(); srv.close();
})();

#!/usr/bin/env node
/* Duck Dunk Diving - plays the game in a headless browser, in real time, with uneven frames (screens never draw evenly
   long frames, and a robot player at exactly 1/60 s once hid a bug that killed every bike run).

   node tools/play_test.js [race|wrestle|bike|swim|dive|lessons|all] [--shots DIR] [--runs N] [--size WxH] [--quit N] [--secs S] [--tier T] [--dojo ID]

   --quit: the wrestling robot stands still after this many ring-outs (3), to be pushed out
   --react MIN,MAX: how soon the wrestling robot reacts, in s (0.12,0.28; a person: about 0.22,0.42)
   --secs: how long a lesson's robot may play (120), the CONTINUE included
   --tier: the difficulty to play, 0 (NORMAL, the default) to 4 (LEGEND); the duck gets the level that opens it
   --flip: how often the bike robot flips off a ramp (0.3); --hoperr: how far off its hops may be, in s (0.12)
   --dojo: the race is run at this dojo (old, harbor, neon, gold), the races before it won

   Runs take turns at 1280x720 and 390x844 (a phone), unless --size names one.

   Serves the folder itself. Fails on any error in the page. Needs Playwright (require('playwright')). */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');

const ROOT = path.join(__dirname, '..');
const args = process.argv.slice(2), what = args.find((a) => !a.startsWith('--')) || 'all';
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const SHOTS = opt('shots', null), RUNS = +opt('runs', 1), SIZE = opt('size', null), QUIT = +opt('quit', 3), REACT = opt('react', '0.12,0.28').split(',').map(Number);
const TIER = +opt('tier', 0), DOJO = opt('dojo', null);     // --dojo harbor: race there (the dojos before it won)
const sizeOf = (n) => (SIZE ? SIZE.split('x').map(Number) : n % 2 ? [390, 844] : [1280, 720]);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };

function serve() {
  return new Promise((res) => {
    const srv = http.createServer((q, r) => {
      const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html'));
      if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
      r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
      fs.createReadStream(f).pipe(r);
    }).listen(0, () => res(srv));
  });
}

// in the page: frames 6 to 45 ms apart, never even. window.__hold stops the clock (for a photo of a moment), __release() goes on
const UNEVEN = `(() => { const q = [];
  const raf = (cb) => setTimeout(() => { if (window.__hold) q.push(cb); else cb(performance.now()); }, 6 + Math.random() * 39);
  window.__release = () => { window.__hold = false; q.splice(0).forEach(raf); };
  window.requestAnimationFrame = raf; })();`;
// in the page: no CrazyGames SDK (it is not reachable from here, and tests must not wait for it)
async function open(browser, w, h, uneven) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/crazygames|ERR_|Failed to load resource/i.test(m.text())) errors.push('console: ' + m.text()); });
  await page.route(/crazygames/, (r) => r.abort());
  if (uneven) await page.addInitScript(UNEVEN);
  await page.goto(BASE + '/index.html');
  await page.waitForFunction(() => window.DDD && DDD.game && DDD.game.started, null, { timeout: 20000 });
  // a player who has learned the three lessons
  await page.evaluate(() => {
    const S = DDD.debug.SAVE;
    Object.assign(S.stats, { dive_best: 5, swim_best: 6, bike_best: 4, runs: 3 });
    Object.assign(S, { intro: true, told: { dive: true, swim: true, bike: true } });
  });
  return { page, errors };
}
// --tier: the game learned, the level that opens the tier, and the tier picked (startRun then plays it)
async function onTier(page, id) {
  if (!TIER) return;
  await page.evaluate(([g, t]) => {
    const S = DDD.debug.SAVE, lv = DDD.TIERS[t].lv;
    S.stats[g + '_pts'] = Math.max(S.stats[g + '_pts'] || 0, 5 * lv * (lv - 1));
    S.told[g] = true; S.diff[g] = t;
  }, [id, TIER]);
}

// the bike robot, for the lesson and the race's bike leg: GO held all the time (it never turns him over), HOP when a box or
// a tyre ahead is where a hop's top clears it (off by up to window.__botHopErr s, at random), and now and then a flip fresh
// off a ramp (window.__botFlip: how often). go(on), hop(): its presses; st: what it keeps between frames
const BIKE_THINK = `(D, R, go, hop, st) => {
  const b = R.bike;
  go(R.phase === 'ride' || R.phase === 'ready');
  if (R.phase !== 'ride') return;
  if (b.on) {
    st.air = false;
    const v = Math.max(b.v, 1), top = 520 / 950;
    let when = Infinity, next = null;
    for (const r of [b.on]) {                    // what is on its own roof (not what it sees across the gap)
      for (const o of r.boxes) if (!o.hit && !o.over && o.x > b.x && (o.x - b.x - 30) / v < when) { when = (o.x - b.x - 30) / v; next = o; }
      const t = r.tyre;
      if (t && t.go && !t.fall && !t.hit && !t.over && t.x > b.x && (t.x - b.x) / (v - t.v) < when) { when = (t.x - b.x) / (v - t.v); next = t; }
    }
    // now and then (__botMiss) it does not see one coming, and goes through it
    st.seen = st.seen || new WeakMap();
    if (next && !st.seen.has(next)) st.seen.set(next, Math.random() >= (window.__botMiss || 0));
    if (when - top <= (st.err || 0) && st.seen.get(next)) { hop(); st.err = (Math.random() - 0.5) * (window.__botHopErr || 0); return; }
    // too slow for the gap ahead, or now and then for big air: a tap on the ramp (he hops at its top). At a roof that just
    // ends: a hop near the edge
    const r = b.on, n = R.roofs.find((o) => o.i === r.i + 1), ramp = r.ramp >= 0 && b.mid > r.x1 - D.A.meta.bike.ramps[r.ramp][0];
    if (st.ramp !== r.i && ramp) { st.ramp = r.i; if (n && b.v < n.need * 1.04 || Math.random() < (window.__botBig || 0)) { st.big = true; hop(); } }
    if (n && r.ramp < 0 && b.v < n.need * 1.04 && b.mid > r.x1 - 60 - b.v * (st.err2 || 0)) { hop(); st.err2 = Math.random() * (window.__botHopErr || 0); }
  } else {
    if (!st.air) { st.air = true; st.flip = b.since > 1 && b.vy > 300 && Math.random() < (window.__botFlip || 0); if (st.big) { st.flip = Math.random() < (window.__botFlip || 0) * 2; st.big = false; } }
    if (st.flip && b.air > 0.2) { hop(); st.flip = false; }
  }
}`;

// the robot player for the race, run in the page on every frame
const RACE_BOT = (bikeSrc) => {
  const D = window.DDD, R = D.debug.R, race = D.games.find((g) => g.id === 'race'), S = race.test.S;
  const dive = D.games.find((g) => g.id === 'dive').test, bikeThink = eval(bikeSrc), bst = {};
  let held = false, log = [], lastLeg = -1, lastPhase = '';
  const press = (on) => { if (on !== held) { held = on; D.input(on ? 'keydown' : 'keyup'); } };
  function think() {
    if (S.phase !== lastPhase || S.leg !== lastLeg) { log.push({ leg: S.leg, phase: S.phase, clock: +S.clock.toFixed(2) }); lastLeg = S.leg; lastPhase = S.phase; }
    if (D.game.overlay || S.phase !== 'run') return press(false);
    const id = S.cur.id;
    if (id === 'swim') {
      if (R.phase === 'ready') return press(!held);        // tap to go
      const d = R.duck, o = R.junk.find((q) => !q.passed && q.x > d.x - 60);
      const want = o ? o.lane : 0;
      press(d.y + d.vy * 0.12 > want + 6);
    } else if (id === 'bike') {
      bikeThink(D, R, press, () => { D.input('keydown', 'ArrowUp'); D.input('keyup', 'ArrowUp'); }, bst);
    } else {
      if (R.phase === 'aim') {
        const ring = R.ring, at = ring.base + ring.amp * Math.sin((R.time + 1.45) * ring.spd + ring.ph);
        R.botWant = (dive.solveV(at, R.wind) - dive.VMIN) / (dive.VMAX - dive.VMIN);
        return press(true);
      }
      if (R.phase === 'charge') return press(!(R.pdir > 0 && R.power >= R.botWant));
      press(false);
    }
  }
  (function loop() { think(); if (!window.__botStop) requestAnimationFrame(loop); })();
  window.__botLog = log;
};

// the robot player for wrestling, run in the page on every frame: it digs in when he rears up and lets go while he is
// dizzy, each after a human's reaction time, and stops the clock for a photo the first time a moment comes (see PHOTO).
// After window.__botQuit ring-outs it stands still, to be pushed out.
const PHOTO = { 'ready:idle': 1.2, 'fight:wind': 0.25, 'fight:stun': 0.12, 'fight:skid': 0.12, 'fight:back': 0.1, 'fight:out': 0.3,
  'fight:enter': 0.45, 'ko:win': 0.45, 'fight:gwind': 0.25, 'fight:recoil': 0.08, 'fight:glunge': 0.15 };
const WRESTLE_BOT = ([photo, rmin, rmax]) => {
  const D = window.DDD, R = D.debug.R, him = D.games.find((g) => g.id === 'wrestle').test.him;
  let held = false, seen = '', since = 0, react = 0.2, wait = 0, last = performance.now();
  const log = (window.__botLog = []), lets = (window.__botLets = []), shot = {};
  const press = (on) => {
    if (on === held) return;
    if (!on && him.state === 'stun') lets.push(him.t);    // how long he had been dizzy when it let go
    held = on; D.input(on ? 'keydown' : 'keyup');
  };
  function think() {
    const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000), key = R.phase + ':' + him.state;
    last = now;
    if (key !== seen) { seen = key; since = 0; react = rmin + Math.random() * (rmax - rmin); wait = 0.03 + Math.random() * 0.3; log.push(key); }
    since += dt;
    if (photo[key] && !shot[key] && since >= photo[key] && !D.game.overlay) { shot[key] = 1; window.__photo = key; window.__hold = true; }
    if (D.game.overlay || D.game.mode !== 'play') return press(false);
    if (R.phase === 'ready') return press(since > 1.5 && !held);   // a tap to begin
    if (R.phase !== 'fight' || R.beaten >= window.__botQuit) return press(false);
    if (since < react) return;                              // still seeing it
    const s = him.state;
    if (s === 'wind' || s === 'lunge' || s === 'recoil') press(true);
    else if (s === 'gwind' || s === 'glunge') press(false);  // he goes for a grab: let go
    else if (s === 'stun') press(since < react + wait);     // let go: soon (a perfect shove) or a bit later (after a grab at nothing: a tap)
    else press(false);
  }
  (function loop() { think(); if (!window.__botStop) requestAnimationFrame(loop); })();
};

// the robot player for the three lessons on their own, run in the page on every frame: the race robot's ways (swim to the
// bread's lane, pedal on the roofs and let go in the air, aim for where the ring will be), plus what the lessons have
// further on. window.__botAim: how far off its jumps are (0: right on the ring)
const LESSON_BOT = ([id, bikeSrc]) => {
  const D = window.DDD, R = D.debug.R, dive = D.games.find((g) => g.id === 'dive').test, bikeThink = eval(bikeSrc), bst = {};
  let held = false;
  const press = (on) => { if (on !== held) { held = on; D.input(on ? 'keydown' : 'keyup'); } };
  function think() {
    if (D.game.overlay || D.game.mode !== 'play') return press(false);
    if (id === 'swim') {
      if (R.phase === 'ready') return press(!held);
      if (R.phase !== 'swim') return press(false);
      const d = R.duck, o = R.junk.find((q) => !q.passed && q.x > d.x - 60), want = o ? o.lane : 0;
      press(d.y + d.vy * 0.12 > want + 6);
    } else if (id === 'bike') {
      bikeThink(D, R, press, () => { D.input('keydown', 'ArrowUp'); D.input('keyup', 'ArrowUp'); }, bst);
    } else {
      if (R.phase === 'aim') {
        // where the ring will be when he comes down: after the charge (up to the power it takes) and the flight
        const ring = R.gold && Math.random() < 0.5 ? R.gold : R.ring, off = (window.__botAim || 0) * (Math.random() - 0.5);
        let at = ring.x, want = 0.5;
        for (let i = 0; i < 4; i++) {
          const v = dive.solveV(at + off, R.wind);
          want = (v - dive.VMIN) / (dive.VMAX - dive.VMIN);
          at = ring.base + ring.amp * Math.sin((R.time + want / (R.pspeed * (1 - D.perks.get('steady'))) + dive.flightT(v)) * ring.spd + ring.ph);
        }
        R.botWant = want;
        return press(true);
      }
      if (R.phase === 'charge') return press(!(R.pdir > 0 && R.power >= R.botWant));
      press(false);
    }
  }
  (function loop() { think(); if (!window.__botStop) requestAnimationFrame(loop); })();
};
// moments to photograph, the first time each comes (checked in the page every few frames)
const MOMENTS = {
  bike: { box: '(DDD.debug.SAVE.stats.boxes || 0) > (window.__n0.boxes || 0)', over: '(DDD.debug.SAVE.stats.hops || 0) > (window.__n0.hops || 0)',
    hop: "(() => { const R = DDD.debug.R, b = R.bike; return R.phase === 'ride' && !b.on && b.since > 0.25 && b.since < 0.4; })()",
    tire: "DDD.debug.R.roofs.some((r) => r.tyre && r.tyre.go && !r.tyre.fall && Math.abs(r.tyre.x - DDD.debug.R.bike.x) < 420)",
    flip: "(() => { const b = DDD.debug.R.bike; return !b.on && b.flip > 2 && b.flip < 4; })()",
    flat: "(() => { const R = DDD.debug.R, r = R.roofs.find((o) => o.i === R.at); return R.phase === 'ride' && !R.bike.on && r && r.ramp < 0; })()",
    birds: "DDD.debug.R.roofs.some((r) => r.birds.some((o) => o.fly && o.t > 0) && Math.abs(r.x0 - DDD.debug.R.bike.x) < 600)",
    crash: "DDD.debug.R.phase === 'crash' && DDD.debug.R.pt > 0.25" },
  swim: {
    stretch: "(() => { const c = DDD.debug.coach; return /CROSSING|JAM|AWAY|ALLEY|DEEP END/.test(c.say || '') && c.dur - c.sayT > 0.5; })()",
    fish: "DDD.debug.R.junk.some((o) => o.parts.some((p) => p.name === 'fish') && Math.abs(o.x - DDD.debug.R.duck.x) < 320 && !o.passed)",
    jelly: "DDD.debug.R.junk.some((o) => o.parts.some((p) => p.name === 'jelly') && Math.abs(o.x - DDD.debug.R.duck.x) < 300 && !o.passed)",
    anchor: "DDD.debug.R.junk.some((o) => o.parts.some((p) => p.name === 'anchor') && o.x - DDD.debug.R.duck.x < 520 && !o.passed)",
    splash: "DDD.debug.R.junk.some((o) => o.wet && o.x - DDD.debug.R.duck.x < 200 && !o.passed)",
    vent: "DDD.debug.R.vents.some((v) => Math.abs(v.x - DDD.debug.R.duck.x) < 90)",
    ring: '(DDD.debug.SAVE.stats.rings || 0) > (window.__n0.rings || 0)',
    deep: "DDD.debug.R.made > 40 && DDD.debug.R.passed > 37 && DDD.debug.R.passed < 40" },
  dive: {
    hoop: "(() => { const R = DDD.debug.R; return R.hoop && R.phase === 'fly' && Math.abs(R.duck.x - R.hoop.x) < 90; })()",
    through: '(DDD.debug.SAVE.stats.hoops || 0) > (window.__n0.hoops || 0)',
    gull: "DDD.debug.R.gulls && DDD.debug.R.gulls.length > 0 && DDD.debug.R.phase === 'fly'",
    squawk: '(DDD.debug.SAVE.stats.gulls || 0) > (window.__n0.gulls || 0)',
    ball: "DDD.debug.R.ball && DDD.debug.R.phase === 'charge'",
    boing: "DDD.debug.R.bounced && DDD.debug.R.phase === 'fly'",
    trick: '(DDD.debug.SAVE.stats.tricks || 0) > (window.__n0.tricks || 0)',
    gold: "DDD.debug.R.gold && DDD.debug.R.phase === 'charge'",
    golddunk: '(DDD.debug.SAVE.stats.golds || 0) > (window.__n0.golds || 0)',
  },
};

async function lessonRun(browser, id, w, h, n, secs) {
  const { page, errors } = await open(browser, w, h, true);
  await onTier(page, id);
  await page.evaluate((g) => { window.__n0 = Object.assign({}, DDD.debug.SAVE.stats); DDD.debug.startRun(g); }, id);
  await page.evaluate(([f, e]) => { window.__botFlip = f; window.__botHopErr = e; }, [+opt('flip', 0.3), +opt('hoperr', 0.12)]);
  await page.evaluate(LESSON_BOT, [id, BIKE_THINK]);
  const t0 = Date.now(), overs = [], seen = {}, moments = MOMENTS[id] || {};
  for (;;) {
    const st = await page.evaluate((m) => { const out = { ov: DDD.game.overlay, score: DDD.debug.R.score, phase: DDD.debug.R.phase, hit: [] };
      for (const k in m) { try { if (eval(m[k])) out.hit.push(k); } catch (e) { out.hit.push('error ' + k + ': ' + e.message); } }
      return out; }, moments);
    for (const k of st.hit) {
      if (k.startsWith('error')) { errors.push(k); continue; }
      if (seen[k]) continue;
      seen[k] = 1;
      await page.evaluate(() => { window.__hold = true; });
      await page.waitForTimeout(60);
      await shot(page, `${id}${n}_${w}x${h}_${k}`);
      await page.evaluate(() => window.__release());
    }
    if (st.ov === 'over') {
      await page.waitForTimeout(1000);
      await shot(page, `${id}${n}_${w}x${h}_over${overs.length}`);
      overs.push({ score: st.score, news: await page.evaluate(() => DDD.debug.R.news.slice()) });
      overs[overs.length - 1].end = await page.evaluate(() => DDD.debug.R.end);
      if (overs.length > 1) break;
      await page.evaluate(() => DDD.debug.overlays.over.btns.find((b) => b.label === 'CONTINUE').on());
      await page.waitForTimeout(3600);
      const back = await page.evaluate(() => ({ ov: DDD.game.overlay, ph: DDD.debug.R.phase }));
      if (back.ov) errors.push('no second go after the ad: ' + JSON.stringify(back));
    }
    if (Date.now() - t0 > secs * 1000) { overs.push({ score: st.score, news: ['still going after ' + secs + ' s'] }); break; }
    await page.waitForTimeout(120);
  }
  const res = await page.evaluate((g) => { window.__botStop = true; const S = DDD.debug.SAVE.stats, n0 = window.__n0, out = {};
    for (const k in S) if ((S[k] || 0) !== (n0[k] || 0) && !k.endsWith('_pts')) out[k] = (S[k] || 0) - (n0[k] || 0);
    return out; }, id);
  await page.close();
  return { res, overs, seen: Object.keys(seen), errors };
}

async function shot(page, name) {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: path.join(SHOTS, name + '.png') });
}

async function raceRun(browser, w, h, n) {
  const { page, errors } = await open(browser, w, h, true);
  await page.evaluate(() => DDD.debug.setMode('train'));
  if (DOJO) {
    await page.evaluate((id) => {
      const DJ = DDD.dojos, S = DDD.debug.SAVE, to = DJ.DOJOS.find((d) => d.id === id);
      for (const d of DJ.DOJOS) { if (d === to) break; S.stats[DJ.winsKey(d)] = 1; S.stats.race_wins = (S.stats.race_wins || 0) + 1; }
      S.told.race_end = true;
      DJ.travel(to);
    }, DOJO);
    await page.waitForTimeout(600);
  }
  await shot(page, `train_${w}x${h}`);
  await onTier(page, 'race');
  await page.evaluate(() => DDD.debug.startRun('race'));
  await page.evaluate(RACE_BOT, BIKE_THINK);
  const t0 = Date.now(), seen = {};
  for (;;) {
    const st = await page.evaluate(() => { const S = DDD.games.find((g) => g.id === 'race').test.S; return { leg: S.leg, phase: S.phase, mode: DDD.game.mode, ov: DDD.game.overlay, rp: DDD.debug.R.phase, si: DDD.story.i }; });
    const key = st.mode === 'story' ? 'story' + st.si : st.ov ? 'over' : st.phase + st.leg;
    const wait = { run0: 2500, done2: 1500 }[key] || (st.mode === 'story' ? 1800 : 900);   // the result's banner and bubble; a caption typed out
    if (!seen[key]) { seen[key] = 1; await page.waitForTimeout(wait); await shot(page, `race${n}_${w}x${h}_${key}`); }
    if (st.mode === 'story') { await page.evaluate(() => DDD.input('keydown')); await page.waitForTimeout(250); }
    if (st.ov === 'over') break;
    if (Date.now() - t0 > 150000) { errors.push('race did not end in 150 s: ' + JSON.stringify(st)); break; }
    await page.waitForTimeout(200);
  }
  const res = await page.evaluate(() => { window.__botStop = true; const S = DDD.games.find((g) => g.id === 'race').test.S;
    return { won: S.won, clock: +S.clock.toFixed(2), margin: +S.margin.toFixed(2), robo: S.robo.map((t) => +t.toFixed(2)), crashes: DDD.debug.SAVE.stats.race_crashes || 0,
      score: DDD.debug.R.score, log: window.__botLog, news: DDD.debug.R.news, told: DDD.debug.SAVE.told.race_end || false }; });
  await page.close();
  return { res, errors };
}

async function wrestleRun(browser, w, h, n) {
  const { page, errors } = await open(browser, w, h, true);
  await page.evaluate(() => DDD.debug.setMode('train'));
  await page.waitForTimeout(700);
  await shot(page, `wtrain_${w}x${h}`);
  await onTier(page, 'wrestle');
  await page.evaluate((q) => { window.__botQuit = q; DDD.debug.startRun('wrestle'); }, QUIT);
  await page.evaluate(WRESTLE_BOT, [PHOTO, REACT[0], REACT[1]]);
  const t0 = Date.now(), overs = [];
  for (;;) {
    const st = await page.evaluate(() => ({ photo: window.__photo, ov: DDD.game.overlay, demo: !!(DDD.ads && DDD.ads.demo), beaten: DDD.debug.R.beaten,
      score: DDD.debug.R.score, line: +DDD.debug.R.line.toFixed(2) }));
    if (st.photo) {
      await shot(page, `wrestle${n}_${w}x${h}_${st.photo.replace(':', '_')}`);
      await page.evaluate(() => { window.__photo = null; window.__release(); });
    }
    if (st.ov === 'over') {
      await page.waitForTimeout(1200);
      await shot(page, `wrestle${n}_${w}x${h}_over${overs.length}`);
      overs.push({ beaten: st.beaten, score: st.score, news: await page.evaluate(() => DDD.debug.R.news.slice()), end: await page.evaluate(() => DDD.debug.R.end + ' by ' + DDD.debug.R.foe) });
      if (overs.length > 1) break;
      // watch the ad for another go, then three more rivals
      await page.evaluate((q) => { window.__botQuit = DDD.debug.R.beaten + q; DDD.debug.overlays.over.btns.find((b) => b.label === 'CONTINUE').on(); }, QUIT);
      await page.waitForTimeout(3600);
      const back = await page.evaluate(() => ({ ov: DDD.game.overlay, ph: DDD.debug.R.phase, line: DDD.debug.R.line }));
      if (back.ov || back.ph !== 'ready' && back.ph !== 'fight') errors.push('no second go after the ad: ' + JSON.stringify(back));
    }
    if (Date.now() - t0 > 180000) { errors.push('wrestling did not end in 180 s: ' + JSON.stringify(st)); break; }
    await page.waitForTimeout(120);
  }
  const res = await page.evaluate(() => { window.__botStop = true; const S = DDD.debug.SAVE.stats;
    return { log: window.__botLog, lets: window.__botLets, stats: { ringouts: S.ringouts || 0, blocks: S.blocks || 0, flawless: S.flawless || 0, shoves: S.shoves || 0, best: S.wrestle_best || 0 },
      told: !!DDD.debug.SAVE.told.wrestle, own: DDD.debug.SAVE.own.slice() }; });
  await page.close();
  return { res, overs, errors };
}

let BASE;
(async () => {
  const srv = await serve();
  BASE = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch();
  let bad = 0;
  try {
    if (what === 'race' || what === 'all') {
      for (let n = 0; n < RUNS; n++) {
        const [w, h] = sizeOf(n);
        const { res, errors } = await raceRun(browser, w, h, n);
        console.log(`race ${n + 1} at ${w}x${h}${TIER ? ' on ' + ['NORMAL', 'HARD', 'EXPERT', 'MASTER', 'LEGEND'][TIER] : ''}: ${res.won ? 'WON' : 'lost'} in ${res.clock}s (Robo ${res.robo.join(' + ')}), margin ${res.margin}, crashes ${res.crashes}, score ${res.score}, ending shown: ${res.told}`);
        console.log('  legs: ' + res.log.map((e) => `${e.leg}:${e.phase}@${e.clock}`).join('  ') + '  news: ' + res.news.join(' | '));
        if (errors.length) { bad++; console.log('  ERRORS:\n  ' + errors.join('\n  ')); }
      }
    }
    for (const id of ['bike', 'swim', 'dive']) {
      if (what !== id && what !== 'all' && what !== 'lessons') continue;
      for (let n = 0; n < RUNS; n++) {
        const [w, h] = sizeOf(n);
        const { res, overs, seen, errors } = await lessonRun(browser, id, w, h, n, +opt('secs', 120));
        console.log(`${id} ${n + 1} at ${w}x${h}${TIER ? ' on ' + ['NORMAL', 'HARD', 'EXPERT', 'MASTER', 'LEGEND'][TIER] : ''}: ` +
          overs.map((o) => `score ${o.score}${o.end ? ', ended by ' + o.end : ''} (${o.news.join(' | ') || 'no news'})`).join('; then ') +
          `; stats ${JSON.stringify(res)}; moments seen: ${seen.join(', ') || '-'}`);
        if (errors.length) { bad++; console.log('  ERRORS:\n  ' + errors.join('\n  ')); }
      }
    }
    if (what === 'wrestle' || what === 'all') {
      for (let n = 0; n < RUNS; n++) {
        const [w, h] = sizeOf(n);
        const { res, overs, errors } = await wrestleRun(browser, w, h, n);
        console.log(`wrestle ${n + 1} at ${w}x${h}${TIER ? ' on ' + ['NORMAL', 'HARD', 'EXPERT', 'MASTER', 'LEGEND'][TIER] : ''}: ` +
          overs.map((o) => `out after ${o.beaten} rivals (${o.end}), score ${o.score} (${o.news.join(' | ') || 'no news'})`).join('; then ') +
          `; stats ${JSON.stringify(res.stats)}, learned: ${res.told}`);
        const counts = {};
        res.log.forEach((k) => { counts[k] = (counts[k] || 0) + 1; });
        console.log('  moments: ' + Object.entries(counts).map(([k, v]) => k + ' x' + v).join(', '));
        const lets = res.lets.slice().sort((a, b) => a - b);
        console.log(`  let go ${lets.length} times while he was dizzy, after ${lets.length ? lets[0].toFixed(2) + ' to ' + lets[lets.length - 1].toFixed(2) + ' s (median ' + lets[lets.length >> 1].toFixed(2) + ')' : '-'}`);
        if (overs.length < 2) errors.push('expected two game-overs (one continued), saw ' + overs.length);
        if (errors.length) { bad++; console.log('  ERRORS:\n  ' + errors.join('\n  ')); }
      }
    }
  } finally {
    await browser.close();
    srv.close();
  }
  console.log(bad ? 'FAIL' : 'PASS');
  process.exit(bad ? 1 : 0);
})();

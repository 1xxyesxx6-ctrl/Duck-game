/* Duck Dunk Diving - race day: the triathlon against Robo-Duck, the goal of the story, and at each dojo after the old
   one against its own rival (dojos.js). One run of SWIM, BIKE and DIVE against his clock, played with the three lessons'
   own games one after the other. A crash costs time, not the race, and the dunk is the finish line. The rival races
   along on the screen (he never bumps into anything) and on the bar. Winning a dojo's race opens the next dojo. */
(function () {
  'use strict';
  const D = window.DDD, W = D.world, AU = D.audio, ctx = D.ctx, MB = D.A.meta.bike;
  const { R, SAVE, clamp, lerp, pick, addBread, stat, say, learned, vibrate, gameOver } = D.kit;
  const fit = D.shell.fit, DJ = D.dojos;
  const num = (id) => SAVE.stats[id] || 0;
  const level = (id) => Math.floor((1 + Math.sqrt(1 + 0.8 * num(id + '_pts'))) / 2);    // as in game.js
  const lessonGame = (id) => D.games.find((g) => g.id === id);

  // ---------------------------------------------------------------- the course
  const LEGS = ['swim', 'bike', 'dive'], ICONS = ['swim', 'bike', 'fly'];
  const SWIM_FROM = 170, SWIM_TO = 6400;    // the swim's start and its flag
  const BIKE_TO = 6, FLAG_IN = 300;         // the bike's flag stands on roof 6 (the first is 0), this far onto it
  const FAIL = { bonk: true, crash: true, miss: true };   // the lessons' phases after a crash: REVIVE s later he races on
  const REVIVE = 1.2, COUNT = 3, SWITCH = 1.2;
// one thing at a time on the screen: the coach's first word, then 3 2 1 (INTRO, until the first finish); at the end the
// dive's own PERFECT! first, the result's banner SHOW s after the dunk, the panel at END
const INTRO = 1.8, SHOW = 0.9, END = 2.6;
  // Robo-Duck's time for each leg (s), a little slower than a clean run; a later dojo's rival takes its pace of it. Each
  // win at a dojo makes its rival faster, down to SHARP of it, and each harder tier (picked in TRAINING) faster again
  const ROBO = [21, 17, 6], SHARP = 0.82, TIER = [1, 0.96, 0.92, 0.88, 0.84];
  const BONUS = 0.25;                       // s off a leg for every level the duck has in it above 1: training pays
  const AXLE = 55, HUB = 41, WHEEL = 34;    // the bike's measures, as in bike.js

  // leg: 0 swim, 1 bike, 2 dive. phase: count (3 2 1), run, switch (between two legs), done. clock: his race time
  // intro: the coach's time before 3 2 1. note: the training a leg paid (on its banner). ahead: of Robo-Duck after the last leg
// dojo: where the race is (dojos.js), rival: who he races (look: the duck the rival is)
const S = { leg: 0, phase: 'count', t: 0, clock: 0, legT: 0, robo: ROBO, cur: null, won: false, margin: 0, splash: false, ended: false,
  intro: 0, note: '', ahead: false, dojo: DJ.DOJOS[0], rival: DJ.RIVALS.robo, look: null };
  const roboAt = (i) => S.robo.slice(0, i + 1).reduce((a, b) => a + b, 0);   // his time at the end of leg i
  const roboClock = () => S.clock + (S.phase === 'done' ? S.t : 0);       // he goes on when we are done
  const fmt = (t) => (Math.floor(t * 10) / 10).toFixed(1);

  function start() {
    const d = DJ.here(), rv = DJ.RIVALS[d.rival];
    const k = d.pace * lerp(1, SHARP, clamp(num(DJ.winsKey(d)) / 4, 0, 1)) * TIER[R.diff || 0];
    R.race = true;                          // the lessons' games leave out what they have further on (boxes, gulls, fish ...),
    R.extras = d.extras;                    // but at the later dojos
    Object.assign(S, { phase: 'count', t: 0, clock: 0, legT: 0, robo: ROBO.map((t) => t * k * (1 + D.perks.get('robo'))), won: false, margin: 0, splash: false, ended: false,
      intro: SAVE.told.race ? 0 : INTRO, note: '', ahead: false, dojo: d, rival: rv,
      look: rv.robo ? null : Object.assign({ hat: 'none', face: 'none', neck: 'none', back: 'none' }, rv.look) });
    begin(0);
  }
  function begin(i) {
    const g = lessonGame(LEGS[i]), keep = R.score;
    Object.assign(S, { leg: i, cur: g, legT: 0 });
    W.layout(g.view || W.TOWER);
    // the swim and the bike as hard as the dojo's tier; the finish dive by its own score (how much the ring moves, the wind)
    R.legTier = g.id === 'dive' ? 0 : S.dojo.legs;
    if (g.id === 'dive') R.score = S.dojo.dive;
    g.start();
    R.score = keep;
    if (i) say((S.ahead ? pick(['YOU\'RE AHEAD, KID!', 'HE\'S BEHIND YOU!']) : pick(['HE\'S AHEAD! FASTER!', S.rival.robo ? 'CATCH THAT TIN CAN!' : 'CATCH HIM, KID!'])) +
      ['', '|NOW THE BIKE!', '|NOW DIVE! DUNK IT!'][i], 'old_cheer', 2.2);
  }

  // where he is in the race, 0..1 a leg
  function legDone() {
    if (S.cur.id === 'swim') return R.phase === 'swim' && R.duck.x >= SWIM_TO;
    if (S.cur.id === 'bike') { const b = R.bike; return R.phase === 'ride' && b.on && b.on.i >= BIKE_TO && b.x >= b.on.x0 + FLAG_IN; }
    return R.phase === 'dunk';
  }
  function legPart() {
    if (S.cur.id === 'swim') return clamp((R.duck.x - SWIM_FROM) / (SWIM_TO - SWIM_FROM), 0, 1);
    if (S.cur.id === 'bike') {
      const b = R.bike, r = R.roofs.find((o) => o.i === R.at), n = R.roofs.find((o) => o.i === R.at + 1);
      const from = R.at ? r.x0 : SWIM_FROM, to = R.at >= BIKE_TO ? r.x0 + FLAG_IN : n ? n.x0 : r.x1 + 400;
      return clamp((R.at + clamp((b.x - from) / (to - from), 0, 1)) / BIKE_TO, 0, 1);
    }
    return R.phase === 'dunk' ? 1 : 0;
  }
  const mine = () => (S.phase === 'done' ? 1 : (S.leg + (S.phase === 'switch' ? 1 : legPart())) / 3);
  function his() {                          // Robo-Duck's part of the race at the same time on the clock
    const t = roboClock();
    for (let i = 0; i < 3; i++) if (t < roboAt(i)) return (i + (t - (i ? roboAt(i - 1) : 0)) / S.robo[i]) / 3;
    return 1;
  }

  // ---------------------------------------------------------------- the run
  function update(dt) {
    S.t += dt;
    const g = S.cur;
    if (S.phase === 'count') {
      const c = S.t - S.intro, n = Math.ceil(COUNT - c);
      if (n <= COUNT && n !== Math.ceil(COUNT - c + dt)) AU.play(n > 0 ? 'pop' : 'quack');
      if (c >= COUNT) { S.phase = 'run'; S.t = 0; }
      g.update(dt);                         // he bobs, ready
      return;
    }
    if (S.phase === 'switch') { if (S.t >= SWITCH) { S.phase = 'run'; S.t = 0; begin(S.leg + 1); } return; }
    if (S.phase === 'done') return done(dt);
    S.clock += dt; S.legT += dt;
    if (FAIL[R.phase] && R.pt + dt >= REVIVE) { g.revive(); stat('race_crashes', 1); }     // back in the race, minus the time
    g.update(dt);
    if (legDone()) next();
  }
  function next() {
    const i = S.leg, lv = level(LEGS[i]) - 1, cut = Math.min(S.legT / 2, lv * BONUS);
    S.clock -= cut;
    S.note = cut > 0 ? LEGS[i].toUpperCase() + ' LV ' + (lv + 1) + ': -' + cut.toFixed(2) + 'S' : '';
    S.ahead = S.clock < roboAt(i);
    if (i === 2) return finish();
    Object.assign(S, { phase: 'switch', t: 0 });
    AU.play('buy'); vibrate(20);
  }
  function finish() {
    const robo = roboAt(2);
    Object.assign(S, { phase: 'done', t: 0, won: S.clock < robo, margin: robo - S.clock });
    R.end = S.won ? 'won' : 'lost';
    if (S.won) {
      const d = S.dojo, first = !num(DJ.winsKey(d));
      stat('race_wins', 1);
      stat(DJ.winsKey(d), 1);
      R.score += 10;
      addBread(d.prize);
      if (first && DJ.next(d)) R.opened = DJ.next(d);    // the first win here opens the next dojo (the panel has a button there)
    } else addBread(5);
    learned();
  }
  // the result, then the comic after the first win, then the game-over panel
  function done(dt) {
    const t0 = S.t - dt;
    if (t0 < SHOW && S.t >= SHOW) {     // the banner (in hud) says it: the dive's own line for the dunk would cover it
      say('', 'old_cheer', 0.1);
      if (S.won) { AU.play('dunk', true); vibrate([30, 50, 30]); W.sparkles(duckX(), 200, 16); }
      else AU.play('fail');
    }
    if (S.t < END || S.ended) return;
    S.ended = true;
    if (S.won && !SAVE.told.race_end && D.ending) {
      D.ads.gameplayStop();
      D.ending.play(() => { SAVE.told.race_end = true; over(); });
    } else over();
  }
  function over() {
    stat('runs', 1);
    R.continued = true;                   // nothing to continue: the panel offers no CONTINUE, and the run is counted once
    gameOver();
    if (R.opened) R.news.unshift('NEW DOJO: ' + R.opened.name + '!', 'NEW COACH: ' + DJ.COACHES.find((c) => c.id === R.opened.coach).name + '!');
    R.news.unshift((S.won ? 'WON BY ' : 'LOST BY ') + fmt(Math.abs(S.margin)) + 'S');
  }

  function down(p) { if (S.phase === 'run') S.cur.down(p); }
  function up(p) { if (S.phase === 'run') S.cur.up(p); }

  // ---------------------------------------------------------------- drawing
  function duckX() { return S.cur.id === 'swim' ? R.duck.x : S.cur.id === 'bike' ? R.bike.x : R.ring ? R.ring.x : 600; }
  const flag = (x, y) => W.spr(Math.floor(D.t * 3) % 2 ? 'race_flag2' : 'race_flag', x, y);
  function roofY(r, x) {                    // the height of the way over roof r at x, and its slope (bike.js's stretch)
    let i = 1;
    while (i < r.line.length - 1 && x > r.line[i][0]) i++;
    const [ax, ay] = r.line[i - 1], [bx, by] = r.line[i];
    return { y: ay + (by - ay) * (x - ax) / (bx - ax), a: Math.atan2(by - ay, bx - ax) };
  }
  // Robo-Duck on the rooftops, q roofs on (he rides each roof and leaps the gap in the same time)
  function roboRide(q) {
    const i = Math.min(BIKE_TO - 1, Math.floor(q)), f = q - i, r = R.roofs.find((o) => o.i === i), n = R.roofs.find((o) => o.i === i + 1);
    if (!r || !n) return null;
    const x = lerp(i ? r.x0 + 60 : SWIM_FROM, i + 1 >= BIKE_TO ? n.x0 + FLAG_IN : n.x0 + 60, f);
    if (x <= r.x1) { const s = roofY(r, x); return { x: x, y: s.y + WHEEL + HUB, rot: s.a }; }
    if (x >= n.x0) { const s = roofY(n, x); return { x: x, y: s.y + WHEEL + HUB, rot: s.a }; }
    const u = (x - r.x1) / (n.x0 - r.x1), y0 = r.y + MB.ramps[r.ramp][1], h = 160;
    return { x: x, y: lerp(y0, n.y, u) + 4 * h * u * (1 - u) + WHEEL + HUB, rot: Math.atan2(n.y - y0 + 4 * h * (1 - 2 * u), n.x0 - r.x1) * 0.6 };
  }
  // the rival in one of Robo-Duck's poses ('robo_swim1' ...): Robo-Duck's own drawing, or a duck in the rival's colours in
  // the same pose ('swim1' ...), a little smaller than ours. rot in screen radians, as W.spr
  function rival(pose, x, y, k, rot) {
    if (S.rival.robo) return W.spr(pose, x, y, k, rot);
    const sx = W.X(x), sy = W.Y(y), kk = Math.min(1, k + 0.04);
    ctx.save();
    ctx.translate(sx, sy); ctx.scale(kk, kk); ctx.translate(-sx, -sy);
    W.drawDuck(x, y, pose.replace('robo_', '').replace('_jet', ''), rot || 0, S.look);
    ctx.restore();
  }
  // the rival's face on the screen (the edge marker, the bar)
  function rivalUI(x, y, k) {
    if (S.rival.robo) D.spr('robo', x, y, k, k);
    else W.drawDuckUI(x, y, 'stand', k * 0.9, S.look);
  }
  function drawRoboBike(o) {
    const s = W.cam.s, c = Math.cos(o.rot), sn = Math.sin(o.rot), roll = D.t * 14;
    ctx.save();
    ctx.translate(W.X(o.x), W.Y(o.y)); ctx.rotate(-o.rot); ctx.scale(s, s);
    for (const e of [-AXLE, AXLE]) D.spr('bike_wheel', e, HUB, 1, 1, roll);
    D.spr('bike_frame', 0, 0);
    ctx.restore();
    rival('robo_ride' + (1 + Math.floor(roll / 1.6) % 2), o.x + MB.fore * c - MB.up * sn, o.y + MB.fore * sn + MB.up * c, 1, -o.rot);
  }
  // out of sight: a marker on the edge of the screen, on his side
  function edge(x, y) {
    if (W.X(x) > -60 && W.X(x) < D.W + 60) return false;
    const right = W.X(x) > 0, ex = right ? D.W - 70 : 70, ey = clamp(W.Y(y), D.H * 0.3, D.H - 120);
    rivalUI(ex, ey, 0.42);
    D.spr('ic_play', ex + (right ? 56 : -56), ey, 0.6, 0.6, right ? 0 : Math.PI);
    return true;
  }
  function robo() {
    const t = roboClock();
    if (S.cur.id === 'swim') {
      const p = t / S.robo[0];
      if (p >= 1) return void edge(W.vr + 400, 60);
      const x = lerp(SWIM_FROM, SWIM_TO, p), y = 14 + Math.sin(D.t * 3 + 1) * 4;
      if (!edge(x, y)) rival('robo_swim' + (1 + Math.floor(D.t * 7) % 2), x, y, 0.86);
    } else if (S.cur.id === 'bike') {
      const p = (t - roboAt(0)) / S.robo[1];
      if (p >= 1 || p < 0) return void edge(p < 0 ? W.vl - 400 : W.vr + 400, R.bike.y);    // still swimming, or there already
      const o = roboRide(p * BIKE_TO);
      if (!o) return void edge(p * BIKE_TO > R.at ? W.vr + 400 : W.vl - 400, R.bike.y);
      if (!edge(o.x, o.y)) drawRoboBike(o);
    } else {                              // the finish: he jets in over the town and dives into the ring
      const p = (t - roboAt(1)) / S.robo[2], ring = R.ring;
      if (!ring || p < 0.55) return;
      if (p >= 1) {
        if (!S.splash) { S.splash = true; W.splash(ring.x, 1.1); AU.play('splash'); W.pop(S.rival.name + ' IS IN!', ring.x, 420, 56, '#9fd8ff', 1.4); }
        return void rival('robo_swim1', ring.x + 150, 16 + Math.sin(D.t * 3) * 5, 0.86);
      }
      const u = (p - 0.55) / 0.45, x = lerp(W.vl - 160, ring.x, u), y = lerp(1000, 60, u * u);
      const pose = u > 0.7 ? 'robo_dive' : Math.floor(D.t * 12) % 2 ? 'robo_flap_mid_jet' : 'robo_flap_down_jet';
      rival(pose, x, y, 0.86, u > 0.7 ? 0.9 : 0.25);
    }
  }
  function world() {
    if (S.cur.id === 'swim') flag(SWIM_TO, 8);
    if (S.cur.id === 'bike') { const r = R.roofs.find((o) => o.i === BIKE_TO); if (r) flag(r.x0 + FLAG_IN, r.y); }
    robo();
    S.cur.world();
  }
  // the bar: his part of the race against Robo-Duck's, the clock under it. It keeps out of the coach's way: his bubble
  // goes under the score or left of it, so the bar sits right of the score on a wide screen, and low in the sea on a phone
  function hud(y0, half) {
    if (S.phase === 'run') S.cur.hud(y0, half);
    const w = D.tall ? Math.min(D.W - 200, 900) : clamp(D.W / 2 - 300, 360, 700), h = 26, me = mine(), he = his();
    // on a phone it sits over the bike's buttons in the bike leg
    const x0 = D.tall ? D.W / 2 - w / 2 : D.W - 70 - w, y = D.tall ? D.H - (S.cur && S.cur.pads ? 330 : 200) : 124;
    ctx.fillStyle = '#1a1420'; ctx.fillRect(x0 - 6, y - h / 2 - 6, w + 12, h + 12);
    ctx.fillStyle = '#4a3f5c'; ctx.fillRect(x0, y - h / 2, w, h);
    ctx.fillStyle = '#7ad25f'; ctx.fillRect(x0, y - h / 2, w * me, h);
    ctx.fillStyle = '#1a1420';
    for (let i = 1; i < 3; i++) ctx.fillRect(x0 + (w * i) / 3 - 3, y - h / 2, 6, h);
    ICONS.forEach((ic, i) => D.spr('ic_' + ic, x0 + (w * (i + 0.5)) / 3, y, 0.42, 0.42, 0, i === S.leg ? 1 : 0.55));
    rivalUI(x0 + w * he, y + 4, 0.3);                          // the two ride on the bar (his face, the duck in his gear)
    W.drawDuckUI(x0 + w * me, y + 3, 'stand', 0.3, SAVE.wear);
    D.text(fmt(S.clock), x0, y + 50, 34, '#ffffff', 'left');
    D.text(S.rival.tag + ' ' + fmt(roboAt(2)), x0 + w, y + 50, 30, '#9fd8ff', 'right');
    const cy = D.H * 0.3, by = D.H * 0.42;   // 3 2 1 GO over the duck's head; the banners (next leg, the result) lower
    if (S.phase === 'count' && S.t >= S.intro) {
      const c = S.t - S.intro, n = Math.ceil(COUNT - c), k = 1 - (n - (COUNT - c));
      D.text(n, D.W / 2, cy, 200 * (0.6 + 0.4 * W.easeOutBack(Math.min(1, k * 3))), '#ffd640');
    } else if (S.phase === 'run' && S.leg === 0 && S.t < 0.7) D.text('GO!', D.W / 2, cy, 210 * (0.7 + 0.3 * W.easeOutBack(Math.min(1, S.t * 4))), '#9cf27a', 'center', 1 - S.t / 0.7);
    else if (S.phase === 'switch') banner(LEGS[S.leg + 1].toUpperCase() + '!', S.note, '#9fd8ff', S.t, by);
    else if (S.phase === 'done' && S.t >= SHOW) {
      banner(S.won ? 'YOU WIN!' : S.rival.name + ' WINS!', (S.won ? 'WON BY ' : 'LOST BY ') + fmt(Math.abs(S.margin)) + 'S', S.won ? '#ffd640' : '#9fd8ff', S.t - SHOW, by);
    }
  }
  // a ribbon with a word on it, a line under it
  function banner(text, sub, color, t, y) {
    const k = W.easeOutBack(Math.min(1, t * 3)) * 1.7;
    D.spr('ribbon', D.W / 2, y, k, k);
    D.text(text, D.W / 2, y - 4, fit(text, 64 * k / 1.7, 300 * k), '#ffffff');
    if (sub) D.text(sub, D.W / 2, y + 110, 54, color, 'center', Math.min(1, t * 3));
  }

  D.addGame({
    id: 'race', name: 'RACE', icon: 'race',
    get over() { return S.won ? 'YOU WIN!' : S.rival.name + ' WINS!'; },
    need: { stat: 'bike_best', n: 3, text: 'SCORE 3|IN BIKE' },
    get view() { return lessonGame(LEGS[0]).view; },
    get scene() { return S.cur && S.cur.scene; },
    get sayAbove() { return S.cur && S.cur.sayAbove; },
    get multi() { return !!(S.cur && S.cur.multi); },     // the bike leg: GO and HOP at once
    // RACE WINS (all of them) is what the shop's LAUREL and the daily goal count
    stats: Object.assign({ race_wins: 'RACE WINS' }, ...DJ.DOJOS.map((d) => ({ [DJ.winsKey(d)]: 'WINS VS ' + DJ.RIVALS[d.rival].name })),
      { race_crashes: 'RACE CRASHES' }),
    get how() {
      const rv = DJ.rival(), extra = DJ.here().extras ? [['ic_retry', 'THE LESSONS\' TRAPS TOO!']] : [['ic_retry', 'A CRASH COSTS TIME']];
      return [['ic_race', 'BEAT ' + rv.name + '\'S TIME'], ['ic_swim', 'SWIM TO THE FLAG'], ['ic_bike', 'RIDE TO THE FLAG'], ['ring', 'DUNK TO FINISH!']].concat(extra);
    },
    lesson: () => (S.phase === 'count' && S.t < S.intro ? 'RACE DAY, KID!|BEAT ' + S.rival.name + '!' : null),
    start: start, revive() {}, down: down, up: up, update: update, world: world, hud: hud,
    idle(dt) { S.t += dt; },
    pause() { if (S.cur) S.cur.pause(); },
    test: { S: S, mine: mine, his: his, finish: finish, SWIM_TO: SWIM_TO, BIKE_TO: BIKE_TO, ROBO: ROBO },
  });
})();

/* Duck Dunk Diving - lesson one: diving. Hold to charge, let go to leap off the dojo's diving tower, tap to flap
   (2 per dive), dunk into the ring. Further on a dive can bring more: a hoop in the air (fly through it for 2 more),
   gulls (one knocks him back), a beach ball on the water (bounce off it into the ring: a trick shot) and a second,
   gold ring further off (a dunk in it counts double). */
(function () {
  'use strict';
  const D = window.DDD, ctx = D.ctx, W = D.world, AU = D.audio;
  const { R, SAVE, TAU, clamp, lerp, rand, pick, addBread, stat, record, say, learned, hint, vibrate, gameOver, tier, extras: extrasOn } = D.kit;
  const lerpA = (a, b, t) => { let d = b - a; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return a + d * t; };

  // ---------------------------------------------------------------- physics
  const GRAV = 1400, ANG = (52 * Math.PI) / 180, WATER = 42;
  const L0 = { x: W.DUCKX, y: W.GROUND + W.footOf('stand') };
  function flightT(v) { const vy = v * Math.sin(ANG), h = L0.y - WATER; return (vy + Math.sqrt(vy * vy + 2 * GRAV * h)) / GRAV; }
  function landX(v, wind) { const t = flightT(v); return L0.x + v * Math.cos(ANG) * t + 0.5 * (wind || 0) * t * t; }
  function solveV(x, wind) {
    let lo = 30, hi = 4000;
    for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (landX(m, wind) < x) lo = m; else hi = m; }
    return (lo + hi) / 2;
  }
  const VMIN = solveV(150, 0), VMAX = solveV(1070, 0);
  console.assert(Math.abs(landX(solveV(600, 120), 120) - 600) < 1, 'aim solver drifted'); // self-check: aim math round-trips
  // how far along a run is: its score, and on a harder tier a head start (HARD starts where a NORMAL run is at 4 ...). The
  // top two tiers shrink the ring a little more. Each tier is a few dives on from the last, not a wall: a robot that misses
  // now and then still dunks a few on LEGEND
  const HEAD = [0, 4, 8, 11, 14], SMALL = [1, 1, 1, 0.96, 0.92];
  const lvl = () => R.score + HEAD[tier()];
  // early dives get a wider (invisible) dunk zone so new players land a few
  const assist = () => clamp(1 - lvl() / 14, 0, 1);
  const PSPEED0 = 0.7;
  const pspeed = () => PSPEED0 + Math.min(lvl(), 40) * 0.018;   // how fast the power bar runs
  const FLAPS = () => 2 + D.perks.get('flaps');          // a propeller hat gives one more
  // the extras a dive can bring, from these scores on; their tips, the first time in a run
  const FROM = { hoop: 2, ball: 4, gull: 5, gold: 8 };
  const TIPS = { hoop: 'FLY THROUGH THE HOOP|FOR 2 MORE!', ball: 'BOUNCE OFF THE BALL|FOR A TRICK SHOT!', gull: 'MIND THAT GULL!|IT KNOCKS YOU BACK.',
    gold: 'THE GOLD RING|COUNTS DOUBLE!' };
  const HOOP = 62, GULL = 74, BALL = 52;                // how near the hoop's middle counts as through; a gull's and the ball's reach

  // ---------------------------------------------------------------- the dive
  const ring = { base: 620, amp: 0, spd: 1, ph: 0, sc: 1, x: 620, pop: 1, bounce: 0 };
  const duck = { x: L0.x, y: L0.y, vx: 0, vy: 0, rot: 0, pose: 'stand', vis: true, flapT: 0, flaps: 2, rim: false };
  function start() {
    Object.assign(R, { phase: 'respawn', pt: 0.2, power: 0, pdir: 1, pspeed: PSPEED0 + HEAD[tier()] * 0.018, wind: 0, streak: 0, picks: [], missX: 0,
      failPlayed: false, toldMove: false, toldWind: false, ring: ring, duck: duck, told: {}, hoop: null, gulls: [], ball: null, gold: null, bounced: false });
    ring.base = 620;
    newRing(true);
    placeDuck();
  }
  function revive() {
    placeDuck();
    W.poof(duck.x, duck.y, 8);
    R.phase = 'respawn'; R.pt = 0;
  }
  function placeDuck() {
    Object.assign(duck, { x: W.DUCKX, y: L0.y, vx: 0, vy: 0, rot: 0, vis: true, flaps: FLAPS(), rim: false, wall: false, flapT: 0, pose: 'happy' });
  }
  function newRing(first) {
    const s = lvl();
    ring.sc = lerp(1.0, 0.62, clamp(s / 28, 0, 1)) * SMALL[tier()] * (1 + D.perks.get('zone'));       // a cape makes it bigger
    ring.amp = s < 4 ? 0 : Math.min(160, 30 + (s - 4) * 11);
    ring.spd = 0.9 + Math.min(s, 30) * 0.035;
    const lo = 300 + ring.amp, hi = 960 - ring.amp;
    let b = rand(lo, hi);
    for (let i = 0; i < 8 && !first && Math.abs(b - ring.base) < 140 && hi - lo > 300; i++) b = rand(lo, hi);
    if (first) b = rand(430, 700);
    ring.base = b; ring.ph = rand(0, TAU); ring.pop = 0; ring.bounce = 0;
    ring.x = ring.base + ring.amp * Math.sin(R.time * ring.spd + ring.ph);
    R.wind = 0;
    if (s >= 7 && Math.random() < 0.75) R.wind = (Math.random() < 0.5 ? -1 : 1) * rand(40, Math.min(240, 60 + (s - 7) * 12));
    spawnPicks();
    // the coach warns once per run when the ring starts moving and when the wind picks up
    let told = true;
    if (ring.amp && !R.toldMove) { R.toldMove = true; say('IT MOVES NOW.|TIME YOUR JUMP!', 'old_talk', 2.2); }
    else if (R.wind && !R.toldWind) { R.toldWind = true; say('FEEL THAT WIND?|LEAN INTO IT!', 'old_talk', 2.2); }
    else told = false;
    extras(first, told);
  }
  // what else this dive brings: none at first, then one, later sometimes two (on race day: in the later dojos)
  function extras(first, told) {
    Object.assign(R, { hoop: null, gulls: [], ball: null, gold: null, bounced: false });
    const s = lvl(), can = Object.keys(FROM).filter((k) => s >= FROM[k]);
    if (first || !extrasOn() || !can.length || Math.random() < 0.4) return;
    const n = s >= 10 && can.length > 1 && Math.random() < 0.4 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const k = can.splice(Math.floor(Math.random() * can.length), 1)[0];
      ({ hoop: addHoop, gull: addGull, ball: addBall, gold: addGold })[k]();
      if (!told && TIPS[k] && !R.told[k]) { R.told[k] = told = true; say(TIPS[k], 'old_talk', 2.2); }
    }
    if (R.hoop) R.picks = R.picks.filter((p) => Math.hypot(p.x - R.hoop.x, p.y - R.hoop.y) > 160);   // no bread in the hoop's way
  }
  function onPath(x, k) {                               // the point k of the way along a jump that lands at x
    const v = solveV(x, R.wind), t = flightT(v) * k, vx = v * Math.cos(ANG), vy = v * Math.sin(ANG);
    return { x: L0.x + vx * t + 0.5 * R.wind * t * t, y: L0.y + vy * t - 0.5 * GRAV * t * t };
  }
  function addHoop() {                                  // in the air on the way to the ring, a little off it
    for (let i = 0; i < 10; i++) {
      const p = onPath(ring.base + rand(-60, 60), rand(0.35, 0.6)), y = p.y + rand(-20, 80);
      if (W.Y(y + 110) > (D.tall ? 300 : 210) && p.x > 120) { R.hoop = { x: p.x, y: y, got: false, last: -1e9 }; return; }
    }
  }
  function addGull() {                                  // flying to and fro across the way, about as high as the jump goes
    const p = onPath(ring.base, rand(0.3, 0.55)), dir = pick([-1, 1]);
    R.gulls.push({ x: rand(W.vl + 100, W.vr - 100), y: clamp(p.y + rand(-60, 60), 160, 620), dir: dir, sp: rand(140, 220), ph: rand(0, TAU), hit: false, vx: 0, vy: 0, rot: 0 });
  }
  function addBall() {                                  // floating on the water, short of the ring or past it
    const before = ring.base - ring.amp - 170, after = ring.base + ring.amp + 170;
    const x = before > W.POOL_L + 140 && (after > W.vr - 80 || Math.random() < 0.6) ? rand(W.POOL_L + 140, before) : after < W.vr - 80 ? rand(after, W.vr - 80) : null;
    if (x !== null) R.ball = { x: x, sq: 0, ph: rand(0, TAU) };
  }
  function addGold() {                                  // a smaller ring, still, well apart from the other
    const lo = Math.max(320, W.POOL_L + 200), hi = Math.min(1000, W.vr - 110), far = ring.amp + 260;
    const x = ring.base + far < hi ? rand(ring.base + far, hi) : ring.base - far > lo ? rand(lo, ring.base - far) : null;
    if (x !== null) R.gold = { base: x, amp: 0, spd: 1, ph: 0, sc: ring.sc * 0.72, x: x, pop: 0, bounce: 0, gold: true };
  }
  function spawnPicks() {
    R.picks = [];
    if (Math.random() < 0.2) return;
    const n = Math.random() < 0.35 ? 2 : 1;
    const v = solveV(ring.base, R.wind), T = flightT(v);
    const vx = v * Math.cos(ANG), vy = v * Math.sin(ANG);
    for (let k = 0, tries = 0; k < n && tries < 12; tries++) {
      const t = T * (n > 1 ? rand(0.25, 0.38) + k * 0.34 : rand(0.25, 0.72));      // a pair sits apart on the path
      const x = L0.x + vx * t + 0.5 * R.wind * t * t + rand(-50, 50), y = L0.y + vy * t - 0.5 * GRAV * t * t + rand(-20, 70);
      if (W.Y(y) < (D.tall ? 340 : 260) && Math.abs(W.X(x) - D.W / 2) < 190) continue;               // the score would hide it: try another spot
      R.picks.push({ x: x, y: y, ph: rand(0, TAU), got: false }); k++;
    }
  }
  function down() {
    if (R.phase === 'aim' || (R.phase === 'respawn' && R.pt > 0.15)) {
      R.phase = 'charge'; R.power = 0; R.pdir = 1; R.pt = 0; AU.chargeStart();
    } else if (R.phase === 'fly') flap();
  }
  function up() { if (R.phase === 'charge') launch(); }
  function launch() {
    AU.chargeStop();
    const v = lerp(VMIN, VMAX, R.power);
    duck.vx = v * Math.cos(ANG); duck.vy = v * Math.sin(ANG);
    Object.assign(duck, { flaps: FLAPS(), rim: false, flapT: 0 });
    R.phase = 'fly'; R.pt = 0;
    AU.play('whoosh'); AU.play('quack');
    for (let i = 0; i < 4; i++) W.part({ name: 'poof', x: duck.x - 20, y: W.GROUND + 6, vx: -80 - Math.random() * 120, vy: 40 + Math.random() * 60, g: 0, drag: 3, life: 0.45, sc: 0.6 });
  }
  function flap() {
    if (duck.flaps <= 0) { AU.play('nope'); return; }
    duck.flaps--;
    duck.vy = Math.max(duck.vy, 0) * 0.35 + 430;
    duck.vx += 40;
    duck.flapT = 0.32;
    AU.play('flap'); W.feathers(duck.x, duck.y, 2); vibrate(10);
  }
  function stepFly(h) {
    duck.vy -= GRAV * h;
    duck.vx += R.wind * h;
    duck.x += duck.vx * h;
    duck.y += duck.vy * h;
    if (duck.flapT > 0) duck.flapT -= h;
    // a weak hop into a headwind can drop the duck back onto the board: no penalty, just hop again
    if (duck.x < 0 && duck.vy < 0 && duck.y - W.footOf('stand') <= W.GROUND) {
      W.pop('WHOOPS!', W.DUCKX, W.GROUND + 260, 64, '#ffffff', 1.0);
      AU.play('bonk');
      placeDuck(); R.phase = 'respawn'; R.pt = 0;
      return;
    }
    // ...or down onto the pool's edge: bonk and slide off it into the water
    if (duck.y < W.DECK + 60 && duck.x - 36 < W.POOL_L) {
      duck.x = W.POOL_L + 36;
      if (duck.vx < 0) duck.vx = 0;
      if (!duck.wall) { duck.wall = true; AU.play('bonk'); W.pop('OOF!', duck.x + 60, duck.y + 90, 60, '#ffffff', 0.8); }
    }
    const h0 = R.hoop;
    if (h0 && !h0.got && duck.x - duck.vx * h < h0.x && duck.x >= h0.x && Math.abs(duck.y - h0.y) < HOOP) {   // through the hoop
      h0.got = true; R.score += 2; stat('hoops', 1);
      AU.play('coin'); vibrate(15); W.sparkles(h0.x, h0.y, 10); W.pop('HOOP! +2', h0.x, h0.y + 130, 64, '#ffd640', 0.9);
    }
    for (const g of R.gulls) {                            // a gull in the way: he bounces back off it
      if (g.hit || Math.hypot(g.x - duck.x, g.y - duck.y) > GULL) continue;
      Object.assign(g, { hit: true, vx: g.dir * 160, vy: 280 });
      duck.vx = -Math.abs(duck.vx) * 0.25; duck.vy = Math.min(duck.vy, 0) - 160;
      stat('gulls', 1);
      AU.play('bonk'); vibrate(40); W.feathers(g.x + 20, g.y, 5);
      W.pop('SQUAWK!', g.x, g.y + 120, 60, '#ffffff', 0.8);
    }
    const b = R.ball;
    if (b && (b.n || 0) < 3 && duck.vy < 0 && Math.abs(duck.x - b.x) < BALL + 28 && duck.y < WATER + 2 * BALL + 20 && duck.y > WATER + 20) {   // onto the ball: boing
      // on he goes, never straight up (he would bounce on it for ever), and three bounces at most
      duck.vy = Math.max(560, -duck.vy * 0.7); duck.vx = (duck.vx < 0 ? -1 : 1) * Math.max(150, Math.abs(duck.vx) * 0.9); duck.y = WATER + 2 * BALL + 20;
      b.sq = 1; b.n = (b.n || 0) + 1; R.bounced = true;
      AU.play('flap'); AU.play('bonk'); vibrate(20);
      W.pop('BOING!', b.x, 260, 60, '#ffffff', 0.8);
    }
    for (const p of R.picks) {
      if (!p.got && Math.abs(p.x - duck.x) < 78 && Math.abs(p.y - duck.y) < 78) {
        p.got = true; addBread(1); AU.play('coin'); W.sparkles(p.x, p.y, 6); W.pop('+1', p.x, p.y + 40, 50, '#ffe08a', 0.8);
      }
    }
    if (duck.y <= WATER) land();
  }
  function flyPose() {
    if (duck.flapT > 0) {
      duck.pose = ['flap_down', 'flap_up', 'flap_mid'][Math.floor((0.32 - duck.flapT) * 28) % 3];
      duck.rot = lerpA(duck.rot, -0.12, 0.3);
    } else if (duck.vy > 80) {
      duck.pose = ['flap_up', 'flap_mid', 'flap_down'][Math.floor(D.t * 15) % 3];
      duck.rot = lerpA(duck.rot, -0.18, 0.15);
    } else {
      duck.pose = 'dive';
      duck.rot = lerpA(duck.rot, Math.atan2(-duck.vy, duck.vx), 0.22);
    }
  }
  function land() {
    const g = R.gold && Math.abs(duck.x - R.gold.x) < Math.abs(duck.x - ring.x) ? R.gold : ring;   // the ring he comes down nearer to
    const dx = duck.x - g.x, a = assist();
    const zone = (66 + 12) * g.sc, outer = (112 + 16) * g.sc * (1 + 0.25 * a);
    if (Math.abs(dx) <= zone * (1 + 0.45 * a)) return dunk(Math.abs(dx) <= zone * 0.36 * (1 + D.perks.get('perfect')), duck.rim, g);
    if (Math.abs(dx) <= outer && !duck.rim) {         // bonk off the rim: 50/50 in or out
      duck.rim = true;
      duck.y = WATER + 2;
      duck.vy = 420;
      duck.vx = Math.random() < 0.5 ? (g.x - duck.x) / 0.6 : Math.sign(dx) * 230;
      g.bounce = 1;
      AU.play('bonk');
      W.pop('BONK!', duck.x, 200, 60, '#ffffff', 0.8);
      return;
    }
    miss();
  }
  function dunk(perfect, lucky, g) {
    R.phase = 'dunk'; R.pt = 0;
    duck.vis = false;
    const gold = !!g.gold, trick = R.bounced;
    const pts = (perfect ? 2 + Math.min(3, R.streak) : 1) * (gold ? 2 : 1) + (trick ? 2 : 0);
    R.streak = perfect ? R.streak + 1 : 0;
    R.score += pts;
    addBread((perfect ? 2 : 1) + (gold ? 2 : 0));
    if (gold) stat('golds', 1);
    if (trick) stat('tricks', 1);
    W.splash(g.x, perfect ? 1.0 : 0.85);
    g.bounce = 1;
    const label = trick ? 'TRICK SHOT!' : gold ? (perfect ? 'GOLD PERFECT!' : 'GOLD DUNK!') : lucky ? 'LUCKY DUNK!' : perfect ? (R.streak > 1 ? 'PERFECT x' + R.streak : 'PERFECT!') : 'DUNK!';
    W.pop(label, g.x, 300, perfect || gold || trick ? 92 : 80, perfect || gold || trick ? '#ffd640' : '#ffffff', 1.3);
    W.pop('+' + pts, g.x, 190, 60, '#9cf27a', 1.1);
    if (perfect || gold || trick) W.sparkles(g.x, 60, 12);
    AU.play('dunk', perfect);
    vibrate(perfect ? [20, 40, 20] : 25);
    stat('dunks', 1);
    if (perfect) { stat('perfect', 1); record('streak', R.streak); }
    if (!SAVE.told.dive) { learned(); say('THAT\'S IT, KID!|NOW DO IT AGAIN.', 'old_cheer', 2.2, 1); }
    else if (perfect) say(R.streak >= 3 ? 'YOU\'RE ON FIRE!' : pick(['PERFECT FORM!', 'BEAUTIFUL!', 'THAT\'S MY STUDENT!']), 'old_cheer', 1.8, 1);
    else say(lucky ? 'LUCKY... I\'LL TAKE IT.' : pick(['GOOD!', 'NICE DUNK!', 'NOT BAD, KID!']), 'old_talk', 1.4, 1);
  }
  function nextDive() {
    R.pspeed = pspeed();
    newRing(false);
    placeDuck();
    W.poof(duck.x, duck.y, 8);
    AU.play('quack');
    R.phase = 'respawn'; R.pt = 0;
  }
  function miss() {
    const x = clamp(duck.x, 150, W.vr - 90);    // keep the splash on screen even after a huge overshoot
    const g = R.gold && Math.abs(duck.x - R.gold.x) < Math.abs(duck.x - ring.x) ? R.gold : ring;   // the ring he missed
    R.end = R.gulls.some((o) => o.hit) ? 'gull' : R.bounced ? 'ball' : duck.rim ? 'rim' : duck.x < g.x ? 'short' : 'long';
    Object.assign(R, { phase: 'miss', pt: 0, missX: x, streak: 0, failPlayed: false });
    W.splash(x, 1.35);
    duck.vis = false;
    W.pop(duck.x < 240 ? 'TOO SHORT!' : duck.x > ring.x ? 'TOO FAR!' : 'SPLASH!', x, 500, 80, '#9fd8ff', 1.4);   // clear of the coach's bubble
    say(pick(['FOCUS, KID.', 'BREATHE. THEN JUMP.', 'AGAIN. AND AGAIN.']), 'old_sigh', 1.6);
    AU.play('splash');
    vibrate(90);
  }
  function missBob() {
    if (R.pt < 0.42) return;
    Object.assign(duck, { vis: true, pose: 'wet', x: R.missX, y: 24 + Math.sin(D.t * 3) * 6, rot: Math.sin(D.t * 2) * 0.12 });
  }
  function things(dt) {                                // the gulls fly, the ball bobs, the gold ring pops up
    for (const g of R.gulls) {
      if (g.hit) { g.vy -= 900 * dt; g.x += g.vx * dt; g.y += g.vy * dt; g.rot += 8 * dt; continue; }
      g.x += g.dir * g.sp * dt;
      if (g.x > W.vr + 160) g.x = W.vl - 150; else if (g.x < W.vl - 160) g.x = W.vr + 150;
    }
    if (R.ball) R.ball.sq = Math.max(0, R.ball.sq - dt * 3);
    const o = R.gold;
    if (o) { o.pop = Math.min(1, o.pop + dt * 2.8); o.bounce = Math.max(0, o.bounce - dt * 2.2); }
  }
  function update(dt) {
    R.pt += dt;
    ring.x = ring.base + ring.amp * Math.sin(R.time * ring.spd + ring.ph);
    ring.pop = Math.min(1, ring.pop + dt * 2.8);
    ring.bounce = Math.max(0, ring.bounce - dt * 2.2);
    things(dt);
    switch (R.phase) {
      case 'respawn':
        duck.pose = 'happy';
        if (R.pt > 0.45) { R.phase = 'aim'; duck.pose = 'stand'; }
        break;
      case 'aim':
        duck.pose = D.t % 2.6 < 0.12 ? 'blink' : 'stand';
        break;
      case 'charge':
        R.power += R.pdir * dt * R.pspeed * (1 - D.perks.get('steady'));
        if (R.power >= 1) { R.power = 1; R.pdir = -1; } else if (R.power <= 0) { R.power = 0; R.pdir = 1; }
        duck.pose = 'crouch';
        AU.chargeSet(R.power);
        break;
      case 'fly': {
        let acc = dt;
        while (acc > 1e-6 && R.phase === 'fly') { const h = Math.min(acc, 1 / 120); acc -= h; stepFly(h); }
        if (R.phase === 'fly') flyPose();
        break;
      }
      case 'dunk':
        if (R.pt > 1.0) nextDive();
        break;
      case 'miss':
        missBob();
        if (R.pt > 0.55 && !R.failPlayed) { R.failPlayed = true; AU.play('fail'); }
        if (R.pt > 1.6) gameOver();
        break;
    }
  }
  function drawPreview() {
    const v = lerp(VMIN, VMAX, R.power), vx = v * Math.cos(ANG), vy = v * Math.sin(ANG);
    const s = lvl(), T = s >= 12 ? 0.28 : s >= 5 ? 0.38 : 0.5;
    const n = Math.round(T / 0.05);
    for (let i = 1; i <= n; i++) {
      const t = i * 0.05;
      W.spr('dot', L0.x + vx * t + 0.5 * R.wind * t * t, L0.y + vy * t - 0.5 * GRAV * t * t, 1, 0, 1 - i / (n + 1));
    }
  }
  function drawMeter() {
    // horizontal bar above the duck's hat (clear of the screen edge and the sign on phones)
    const s = W.cam.s, w = 200 * s, h = 30 * s, o = 6 * s, x0 = W.X(W.DUCKX) - w / 2, y = W.Y(W.GROUND + 240);
    ctx.fillStyle = '#1a1420'; ctx.fillRect(x0 - o, y - o, w + 2 * o, h + 2 * o);
    ctx.fillStyle = '#4a3f5c'; ctx.fillRect(x0, y, w, h);
    const p = R.power;
    ctx.fillStyle = p < 0.5 ? '#7ad25f' : p < 0.8 ? '#ffd640' : '#f0645a';
    ctx.fillRect(x0, y, w * p, h);
    ctx.fillStyle = '#1a1420';
    for (let i = 1; i < 4; i++) ctx.fillRect(x0 + (w * i) / 4 - s, y, 3 * s, h * 0.4);
  }
  function goldRing(part) {                             // the gold ring, drawn as the dunk ring is (world.js drawRing)
    const o = R.gold, k = o.sc * (o.pop < 1 ? 0.2 + 0.8 * W.easeOutBack(o.pop) : 1);
    const y = 6 + Math.sin(D.t * 2.2 + 1) * 3 - Math.sin(o.bounce * Math.PI) * 10 * o.bounce;
    if (part === 'back') { W.spr('ripple', o.x, 2, k * (1 + 0.08 * Math.sin(D.t * 3)), 0, 0.7); W.spr('ring_gold_back', o.x, y, k); }
    else { W.spr('ring_gold_front', o.x, y, k); if (Math.floor(D.t * 3) % 4 === 0) W.spr('sparkle', o.x + 60 * k, y + 30, 0.7, D.t * 3); }
  }
  function world() {
    W.drawRing('back', ring.x, ring.sc, D.t, ring.pop, ring.bounce);
    if (R.gold) goldRing('back');
    const b = R.ball;
    if (b) W.spr('ball', b.x, WATER + BALL - 30 + Math.sin(D.t * 2 + b.ph) * 4 - b.sq * 14, 1 + b.sq * 0.12, Math.sin(D.t * 0.8 + b.ph) * 0.4);
    for (const p of R.picks) if (!p.got) W.spr('bread', p.x, p.y + Math.sin(D.t * 3 + p.ph) * 8, 1, Math.sin(D.t * 2 + p.ph) * 0.2);
    const h = R.hoop;
    if (h) W.spr('hoop_back', h.x, h.y, 1, Math.sin(D.t * 1.5) * 0.04);
    if (R.phase === 'charge') { drawPreview(); drawMeter(); }
    if (duck.vis) W.drawDuck(duck.x, duck.y, duck.pose, duck.rot, SAVE.wear);
    if (h) { W.spr('hoop_front', h.x, h.y, 1, Math.sin(D.t * 1.5) * 0.04); if (h.got) W.spr('sparkle', h.x, h.y + 100, 0.8, D.t * 4); }
    W.drawRing('front', ring.x, ring.sc, D.t, ring.pop, ring.bounce);
    if (R.gold) goldRing('front');
    for (const g of R.gulls) {
      const fl = Math.floor(D.t * 8 + g.ph) % 2, dir = g.hit ? 1 : g.dir;
      D.spr('gull' + (1 + fl), W.X(g.x), W.Y(g.y + Math.sin(D.t * 3 + g.ph) * 14), dir * W.cam.s, W.cam.s, g.rot);
    }
    // flew off the top of the screen: point at it
    if (duck.vis && W.Y(duck.y + 50) < 0) D.spr('ic_play', clamp(W.X(duck.x), 40, D.W - 40), 46, 0.7, 0.7, -Math.PI / 2);
  }
  // y0: the score's line, half: half its width
  function hud(y0, half) {
    for (let i = 0, n = FLAPS(); i < n; i++) {           // flaps left: the score's wings (a third one further out on the left)
      const side = i % 2 ? 1 : -1;
      D.spr('feather', D.W / 2 + side * (half + 54 + 56 * Math.floor(i / 2)), y0, 0.95, 0.95, 0.4 * side, i < duck.flaps ? 1 : 0.25);
    }
    if (R.wind) {
      const n = 1 + Math.min(2, Math.floor(Math.abs(R.wind) / 90));
      const arrows = (R.wind > 0 ? '>' : '<').repeat(n);
      D.text(R.wind > 0 ? 'WIND ' + arrows : arrows + ' WIND', D.W / 2, y0 + (D.tall ? 164 : 138), 36, '#bfe8ff');
    }
    if (!SAVE.told.dive) {     // the coach says what to do; the hand and the flap reminder stay by the duck
      if (R.phase === 'aim' || R.phase === 'respawn') {
        const press = (Math.sin(D.t * 6) + 1) / 2;
        D.spr('ic_hand', W.X(W.DUCKX) + 60, W.Y(W.GROUND + 300) + 80 + press * 14, 1 - press * 0.12);
      } else if (R.phase === 'fly' && duck.flaps > 0) hint('TAP TO FLAP!', W.X(duck.x), W.Y(duck.y + 180), 46, '#ffd640');
    }
  }

  D.addGame({
    id: 'dive', name: 'DIVE', icon: 'fly', over: 'SPLASH!',
    stats: { dunks: 'DUNKS', perfect: 'PERFECT DUNKS', streak: 'BEST STREAK', hoops: 'HOOPS', golds: 'GOLD DUNKS', tricks: 'TRICK SHOTS' },
    how: [['ic_hand', 'HOLD TO CHARGE'], ['ic_play', 'LET GO TO JUMP'], ['feather', 'TAP TO FLAP, MAX 2'], ['ring', 'DUNK IN THE RING!'],
      ['ball', 'HOOPS AND BALLS SCORE MORE', 0.5], ['gull1', 'MIND THE GULLS', 0.45], ['bread', 'BREAD BUYS OUTFITS']],
    // the first dive ever: the coach talks you through it ('|' breaks a line)
    lesson: () => (R.phase === 'aim' || R.phase === 'respawn' ? 'LESSON ONE: DIVING.|HOLD TO CHARGE, KID!' : R.phase === 'charge' ? 'NOW... LET GO!' : null),
    start: start, revive: revive, down: down, up: up, update: update, world: world, hud: hud,
    idle(dt) { R.pt += dt; missBob(); },
    pause() { AU.chargeStop(); if (R.phase === 'charge') R.phase = 'aim'; },
    test: { solveV: solveV, flightT: flightT, VMIN: VMIN, VMAX: VMAX, extras: extras },   // for automated play
  });
})();

/* Duck Dunk Diving - lesson three: biking. An old bike on the rooftops: hold to pedal and take the ramps at speed. In the air
   holding turns him over and letting go brings him level again, slowly. He has to come down on his wheels. */
(function () {
  'use strict';
  const D = window.DDD, W = D.world, AU = D.audio, ctx = D.ctx, M = D.A.meta.bike;
  const { R, SAVE, TAU, clamp, lerp, rand, pick, addBread, stat, say, learned, vibrate, gameOver } = D.kit;

  // ---------------------------------------------------------------- numbers
  const GRAV = 950, PUSH = 230, ROLL = 200, SLOW = 220;     // falling; speed won by pedalling, lost by rolling, and never lost below SLOW
  const SPIN = 10, TURN = 16, STOP = 60, SAFE = 0.95;       // held in the air he turns at up to SPIN (TURN and STOP: how soon), and how crooked he may land
  const LEDGE = 46;                                         // this far under the edge of a roof his wheels still get him up
  const HUB = 41, WHEEL = 34, AXLE = 55;                    // the hubs are HUB below his centre of gravity and AXLE from the middle
  const START = 170;
  // n: roofs cleared so far
  const pace = (n) => 560 + Math.min(n, 40) * 5;            // top speed
  const ease = (n) => lerp(1.6, 0.9, Math.min(1, n / 40));  // how fast he comes level when he lets go

  // ---------------------------------------------------------------- the rooftops
  // a roof is { i, x0, x1, y, line, edges ... }. The line is the way over it: flat, perhaps over a hump, and up a ramp at its end.
  // At the edges it falls away under him: where a wheel goes over the top of the hump, and at the end of the ramp
  const lean = (k) => Math.atan2(M.ramps[k][1], M.ramps[k][0]);
  // how far he flies off ramp k at speed v, down to a roof that is `rise` higher than this one
  function reach(k, v, rise) {
    const vy = v * Math.sin(lean(k));
    return v * Math.cos(lean(k)) * (vy + Math.sqrt(vy * vy + 2 * GRAV * (M.ramps[k][1] - rise))) / GRAV;
  }
  function spawn() {
    const last = R.roofs[R.roofs.length - 1], n = last ? last.i + 1 : 0, hard = clamp((n - 3) / 45, 0, 1);
    const y = last ? clamp(last.y + rand(-130, 80), -110, 70) : W.DECK;
    // the speed this gap takes (in truth about a tenth less: the edge forgives). At the end who pedals again 0.1 s after landing
    // always makes it, 0.2 s is too late for some
    const need = pace(n - 1) * lerp(0.68, 1.05, hard);
    const x0 = last ? last.x1 + reach(last.ramp, need, y - last.y) - 50 : -1100;
    const hump = n > 4 && !last.hump && Math.random() < 0.4;
    const cols = !last ? 11 : hump ? 7 : pick(hard < 0.5 ? [4, 5] : [3, 4]), x1 = x0 + cols * M.col;
    const ramp = n < 2 ? 0 : n === 2 ? 1 : pick([0, 1, 1, 2, 2]), [len, high] = M.ramps[ramp], [half, top] = M.hump, hx = x0 + 480;
    const line = [[x0, y]].concat(hump ? [[hx - half, y], [hx, y + top], [hx + half, y]] : [], [[x1 - len, y], [x1, y + high]]);
    const roof = { i: n, x0: x0, x1: x1, y: y, cols: cols, line: line, ramp: ramp, hump: hump && hx, bread: null,
      edges: [x1].concat(hump ? [hx - AXLE, hx + AXLE] : []) };
    if (last && Math.random() < 0.7) {                      // bread in the middle of the jump that leads here
      const v = (need + pace(n - 1)) / 2, a = lean(last.ramp), t = reach(last.ramp, v, y - last.y) / (v * Math.cos(a)) / 2;
      roof.bread = { x: last.x1 + v * Math.cos(a) * t, y: last.y + M.ramps[last.ramp][1] + 90 + v * Math.sin(a) * t - GRAV * t * t / 2 };
    }
    R.roofs.push(roof);
  }
  const roofAt = (x) => R.roofs.find((r) => x >= r.x0 && x <= r.x1);
  // the stretch of a roof at x; the first and the last one go on beyond the edges
  function stretch(r, x) {
    let i = 1;
    while (i < r.line.length - 1 && x > r.line[i][0]) i++;
    const [ax, ay] = r.line[i - 1], [bx, by] = r.line[i];
    return { y: ay + (by - ay) * (x - ax) / (bx - ax), a: Math.atan2(by - ay, bx - ax) };
  }
  // with both wheels on it: the height of the hubs' middle at x, and how he leans there
  function seat(r, x) {
    const back = stretch(r, x - AXLE).y, front = stretch(r, x + AXLE).y, a = Math.atan2(front - back, 2 * AXLE);
    return { y: (back + front) / 2 + WHEEL / Math.cos(a), a: a };
  }

  // ---------------------------------------------------------------- the ride
  // (x, y): his centre of gravity, rot: how far he has turned (over backwards is plus), on: the roof he rides on, null in the air
  const bike = {};
  let held = false;
  function mount(r, x) {
    Object.assign(bike, { on: r, mid: x, v: 0, vx: 0, vy: 0, w: 0, air: 0, tilt: 0, lift: 0, dip: 0, roll: 0 });
    place();
  }
  function place() {                                        // mid: where the hubs' middle is. tilt, lift: what is left of a crooked landing
    const b = bike, s = seat(b.on, b.mid);
    b.rot = s.a + b.tilt;
    b.x = b.mid - HUB * Math.sin(b.rot);
    b.y = s.y + AXLE * Math.abs(Math.sin(b.tilt)) + b.lift + HUB * Math.cos(b.rot);
  }
  function ride(h) {
    const b = bike, s = seat(b.on, b.mid), keep = Math.max(0, 1 - 12 * h);
    b.v += clamp((held ? pace(R.at) : SLOW) - b.v, -ROLL * h, PUSH * (1 + D.perks.get('push')) * h);   // a rocket pushes harder
    b.roll += b.v / WHEEL * h;
    b.tilt *= keep; b.lift *= keep;
    const x = b.mid + b.v * Math.cos(s.a) * h;
    if (!b.on.edges.some((e) => b.mid < e && x >= e)) { b.mid = x; return place(); }
    place();
    Object.assign(b, { on: null, vx: b.v * Math.cos(s.a), vy: b.v * Math.sin(s.a), w: 0, air: 0 });
    if (b.vy > 100) AU.play('whoosh');
  }
  function fly(h) {
    const b = bike, off = b.rot - TAU * Math.round(b.rot / TAU), want = held ? SPIN : clamp(-4 * off, -ease(R.at), ease(R.at));
    b.air += h;
    b.w += clamp(want - b.w, -STOP * h, TURN * h);
    b.rot += b.w * h;
    b.roll += b.vx / WHEEL * h;
    b.vy -= GRAV * h;
    b.x += b.vx * h; b.y += b.vy * h;
    if (b.air > 0.1) touch();
  }
  // what comes down first: a wheel or his head
  function touch() {
    const b = bike, c = Math.cos(b.rot), s = Math.sin(b.rot), mx = b.x + HUB * s, my = b.y - HUB * c;
    for (const side of [AXLE, -AXLE]) {
      const x = mx + side * c, r = roofAt(x);
      if (!r || mx > r.x1) continue;                        // the ramp he just left does not count
      const p = stretch(r, x), deep = p.y + WHEEL / Math.cos(p.a) - (my + side * s);
      if (deep > 0) return deep < LEDGE ? land(r, mx, my) : fall(true);
    }
    const x = b.x + 30 * c - 88 * s, r = roofAt(x);
    if (r && b.y + 30 * s + 88 * c - 36 < stretch(r, x).y) return b.x < r.x0 ? fall(true) : wipe(r);
    if (b.y < -330) fall(false);
  }
  function land(r, mx, my) {
    const b = bike, s = seat(r, mx);
    let turns = Math.round((b.rot - s.a) / TAU), off = b.rot - s.a - turns * TAU;
    if (Math.abs(off) > SAFE) {
      if (!D.perks.save('helmet', b.x, b.y)) return wipe(r);
      b.rot -= off; off = 0; turns = 0;                    // the helmet took the knock: he comes down level, and no flip counts
    }
    const hit = b.vx * Math.sin(s.a) - b.vy * Math.cos(s.a);
    b.v = Math.max(SLOW, b.vx * Math.cos(s.a) + b.vy * Math.sin(s.a)) * (1 - 0.5 * clamp((Math.abs(off) - 0.35) / 0.6, 0, 1));
    Object.assign(b, { on: r, mid: mx, tilt: off, dip: clamp(hit / 60, 0, 10) });
    b.lift = my - seat(r, mx).y - AXLE * Math.abs(Math.sin(off));
    place();
    if (hit > 200) { AU.play('thud'); for (const dx of [-70, 0, 70]) W.part({ name: 'poof', x: b.x + dx, y: stretch(r, b.x + dx).y + 8, vx: dx * 2, vy: 50, g: 0, drag: 3, life: 0.4, sc: 0.5 }); }
    score(r.i - R.at, turns);
    R.at = r.i;
  }
  function score(roofs, flips) {
    const n = roofs + 2 * flips;
    if (!n) return;
    R.score += n;
    R.passed += roofs;
    stat('jumps', roofs);
    if (flips) { stat('flips', flips); AU.play('buy'); vibrate(15); W.sparkles(bike.x, bike.y + 60, 8); }
    W.pop(flips ? ['', 'FLIP!', 'DOUBLE FLIP!', 'TRIPLE FLIP!'][Math.min(3, flips)] + ' +' + n : '+' + n, bike.x + 60, bike.y + 170, flips ? 70 : 50, flips ? '#ffd640' : '#9cf27a', 0.9);
    if (!roofs) return;
    if (!SAVE.told.bike && R.passed >= 3) { learned(); say('THAT\'S HOW WE ROLL!|NOW TRY A FLIP, KID.', 'old_cheer', 2.6); }
    else if (R.passed % 15 === 0) say(pick(['FASTER NOW!', 'ROBO-DUCK CAN\'T DO THAT!', 'THAT\'S MY STUDENT!']), 'old_cheer', 1.6);
  }

  // ---------------------------------------------------------------- when it goes wrong
  function crash(back, text, lines) {                       // back: the roof he goes on from after the CONTINUE ad
    Object.assign(R, { phase: 'crash', pt: 0, back: back, failPlayed: false });
    held = false;
    AU.play('bonk'); vibrate(90);
    W.pop(text, bike.x + 60, bike.y + 150, 84, '#9fd8ff', 0.9);
    say(pick(lines), 'old_sigh', 1.6, 0.8);
  }
  function wipe(r) {                                        // not on his wheels: he and the bike part ways
    const b = bike;
    R.duck = { x: b.x, y: b.y + 60, vx: b.vx * 0.45, vy: 330, rot: b.rot % TAU, vr: 7, low: 66, rest: 0 };
    R.wreck = { x: b.x, y: b.y, vx: b.vx, vy: 230, rot: b.rot % TAU, vr: -8, low: 34, rest: Math.PI };
    W.sparkles(b.x, b.y, 8); W.feathers(b.x, b.y + 60, 4);
    crash(r.i, 'OUCH!', ['WHEELS DOWN, KID!', 'THAT WAS YOUR HEAD.', 'AGAIN. AND AGAIN.']);
  }
  function fall(wall) {                                     // between two houses, perhaps off the wall of the next one
    if (wall) { bike.vx = -110; bike.vy = Math.min(bike.vy, 0); W.sparkles(bike.x + 60, bike.y, 8); }
    crash(R.at + 1, wall ? 'BONK!' : 'TOO SLOW!', ['MORE SPEED, KID!', 'MIND THE GAP, KID.', 'PEDAL! PEDAL!']);
  }
  // a loose thing bounces on the roofs until it rests; `low`: its middle is that far above the roof then
  function tumble(o, h) {
    o.vy -= GRAV * h;
    o.x += o.vx * h; o.y += o.vy * h; o.rot += o.vr * h;
    const r = roofAt(o.x), y = r && stretch(r, o.x).y + o.low;
    if (!r || o.y > y || o.y < y - 90) return;
    o.y = y;
    if (o.vy < -150) { AU.play('thud'); o.vy *= -0.35; } else o.vy = 0;
    o.vx *= Math.max(0, 1 - 4 * h); o.vr *= Math.max(0, 1 - 9 * h);
    o.rot += (o.rest + TAU * Math.round((o.rot - o.rest) / TAU) - o.rot) * Math.min(1, 9 * h);
  }
  function wreck(dt) {
    for (let t = dt; t > 1e-6; t -= 1 / 120) {
      const h = Math.min(t, 1 / 120), b = bike;
      if (R.duck) { tumble(R.duck, h); tumble(R.wreck, h); continue; }
      b.vy -= GRAV * h;
      b.x += b.vx * h; b.y += b.vy * h; b.rot -= 1.5 * h;
    }
    if (!R.duck && bike.y < -480 && !R.down) {              // gone in the mist of the alley, among the bins
      R.down = true;
      AU.play('crack'); W.feathers(bike.x + 30, -400, 5); W.poof(bike.x, -440, 9);
    }
  }
  function revive() {                                       // back on a roof, at full speed: a short one leaves no room to gain any
    const r = R.roofs.find((o) => o.i === R.back);
    R.at = R.back;
    R.duck = R.wreck = null; R.down = false;
    mount(r, r.x0 + 130);
    bike.v = pace(R.at);
    W.poof(bike.x, bike.y, 8);
    R.phase = 'ready'; R.pt = 0; held = false;
  }

  // ---------------------------------------------------------------- the run
  function start() {
    Object.assign(R, { phase: 'ready', pt: 0, bike: bike, roofs: [], passed: 0, at: 0, duck: null, down: false });
    held = false;
    spawn();
    mount(R.roofs[0], START);
    look();
  }
  function down() {
    held = true;
    if (R.phase === 'ready') { R.phase = 'ride'; AU.play('quack'); }
  }
  function up() { held = false; }
  function look() {
    W.follow((R.duck || bike).x, START);
    while (R.roofs[R.roofs.length - 1].x1 < W.vr + 1400) spawn();      // always a next one, and the one after it
    while (R.roofs[0].i < R.at && R.roofs[0].x1 < W.vl - 200) R.roofs.shift();
  }
  function update(dt) {
    const b = bike;
    R.pt += dt;
    if (R.phase === 'ride') {
      for (let t = dt; t > 1e-6 && R.phase === 'ride'; t -= 1 / 120) (b.on ? ride : fly)(Math.min(t, 1 / 120));
      for (const p of W.pops) p.x += (b.on ? b.v : b.vx) * dt;         // texts keep up with him
      b.dip *= Math.max(0, 1 - 9 * dt);
      if (b.on && held && Math.random() < dt * 9) W.part({ name: 'poof', x: b.x - 70, y: stretch(b.on, b.x - 70).y + 8, vx: -60, vy: 70, g: 0, drag: 3, life: 0.4, sc: 0.3 });
      for (const r of R.roofs) {
        if (r.bread && Math.hypot(r.bread.x - b.x, r.bread.y - b.y - 30) < 105) {
          addBread(1); AU.play('coin'); W.sparkles(r.bread.x, r.bread.y, 6);
          r.bread = null;
        }
      }
    } else if (R.phase === 'crash') {
      wreck(dt);
      if (R.pt > 0.5 && !R.failPlayed) { R.failPlayed = true; AU.play('fail'); }
      if (R.pt > 1.9) gameOver();
    }
    look();
  }

  function lesson() {
    if (R.phase === 'ready') return 'LESSON THREE: BIKING.|HOLD TO PEDAL, KID!';
    if (R.phase !== 'ride') return null;
    const r = bike.on;
    return r && bike.mid < r.x1 - M.ramps[r.ramp][0] ? 'HOLD TO PEDAL!' : 'NOW LET GO!|LAND ON THE WHEELS!';
  }

  // ---------------------------------------------------------------- drawing
  const odd = (i, c, k) => Math.abs(Math.sin(i * 12.9 + c * 78.2 + k * 37.7) * 4375.8) % 1;     // always the same for the same window
  function scene() {
    const m = D.A.meta.blocks;
    W.tile('blocks', m.y0, 0.55);
    const low = W.Y(m.y0 - m.h * m.scale);
    if (low < D.H) { ctx.fillStyle = 'rgb(' + m.bottom + ')'; ctx.fillRect(0, low - 1, D.W, D.H - low + 1); }
    for (const r of R.roofs) if (r.x1 > W.vl - 30 && r.x0 < W.vr + 30) house(r);
    W.spr('bucket', -106, W.DECK);                          // the coach's seat
  }
  function house(r) {
    const s = W.cam.s, kind = r.i % 2, x = W.X(r.x0), y = W.Y(r.y - 20), w = (r.x1 - r.x0) * s;
    for (let c = 0; c < (r.cols - 1) / 2; c++) {             // things at the back of the roof
      const q = odd(r.i, c, 9), dx = r.x0 + (c * 2 + 0.6 + q * 0.8) * M.col;
      if (r.i && dx < r.x1 - 300) W.spr('roof_' + ['tank', 'aerial', 'washing', 'vent'][Math.floor(q * 40) % 4], dx, r.y);
    }
    ctx.fillStyle = 'rgb(' + M.wall[kind] + ')'; ctx.fillRect(x, y, w, D.H - y);
    for (let c = 0; c < r.cols; c++) {
      const cx = r.x0 + c * M.col;
      if (cx > W.vr || cx + M.col < W.vl) continue;
      for (let top = r.y - 44, k = 0; top > W.vb; top -= M.row, k++) W.spr('wall' + kind + '_' + Math.floor(odd(r.i, c, k) * 3), cx, top);
    }
    ctx.fillStyle = '#1a1420';
    ctx.fillRect(x - 3.5 * s, y, 7 * s, D.H - y); ctx.fillRect(x + w - 3.5 * s, y, 7 * s, D.H - y);
    D.nine('roof', x - 12 * s, W.Y(r.y + 4), w + 24 * s, 48 * s, s);
    if (r.hump) W.spr('ramp_hump', r.hump, r.y);
    W.spr('ramp' + r.ramp, r.x1 - M.ramps[r.ramp][0], r.y);
  }
  function drawBike(x, y, rot, roll) {
    const s = W.cam.s;
    ctx.save();
    ctx.translate(W.X(x), W.Y(y)); ctx.rotate(-rot); ctx.scale(s, s);
    for (const e of [-AXLE, AXLE]) D.spr('bike_wheel', e, HUB, 1, 1, roll);
    D.spr('bike_frame', 0, 0);
    ctx.restore();
  }
  function world() {
    const b = bike, c = Math.cos(b.rot), s = Math.sin(b.rot), up = M.up - (b.dip || 0);
    for (const r of R.roofs) if (r.bread) W.spr('bread', r.bread.x, r.bread.y + Math.sin(D.t * 3 + r.i) * 8, 1, Math.sin(D.t * 2 + r.i) * 0.2);
    if (R.duck) {
      const o = R.duck;
      drawBike(R.wreck.x, R.wreck.y, R.wreck.rot, D.t * 9);
      return W.drawDuck(o.x, o.y, Math.abs(o.vr) > 0.5 ? 'panic' : 'wet', -o.rot, SAVE.wear);
    }
    if (R.down) return;
    const pose = R.phase === 'ride' || R.phase === 'ready' ? 'ride' + (1 + (held || !b.on ? Math.floor(b.roll / 1.6) % 2 : 0)) : 'panic';
    drawBike(b.x, b.y, b.rot, b.roll);
    W.drawDuck(b.x + M.fore * c - up * s, b.y + M.fore * s + up * c, pose, -b.rot, SAVE.wear);
  }
  function hud() {
    if (R.phase !== 'ready') return;
    const press = (Math.sin(D.t * 6) + 1) / 2;
    D.spr('ic_hand', W.X(bike.x + 20), W.Y(bike.y - 160) + press * 14, 1.1 - press * 0.12);
  }

  D.addGame({
    id: 'bike', name: 'BIKE', icon: 'bike', over: 'CRASH!',
    need: { stat: 'swim_best', n: 5, text: 'SCORE 5|IN SWIM' },
    view: { l: -230, r: 870, t: 690, b: -330 }, sayAbove: 480,
    stats: { jumps: 'ROOFS JUMPED', flips: 'FLIPS' },
    how: [['ic_hand', 'HOLD TO PEDAL'], ['ic_bike', 'LET GO IN THE AIR'], ['bike_wheel', 'LAND ON YOUR WHEELS'], ['ic_retry', 'KEEP HOLDING TO FLIP'],
      ['ic_star', 'FLIPS SCORE 2 MORE']],
    lesson: lesson, scene: scene,
    start: start, revive: revive, down: down, up: up, update: update, world: world, hud: hud,
    idle: wreck,
    pause: up,
  });
})();

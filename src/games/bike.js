/* Duck Dunk Diving - lesson three: biking. An old bike on the rooftops, and two buttons: hold GO to pedal (let go and he
   rolls to a stop), tap HOP to hop. A ramp taken at speed throws him over the gap to the next roof. In the air he comes
   level on his own, slowly, and a tap of HOP turns him over backwards once round (a flip): he has to come down on his
   wheels. Further on there is more in the way, and a tap gets him past each: roofs that just end (a short gap: cross it
   at full speed, or hop off the edge), cardboard boxes (hop them, or smash through and lose speed) and tires rolling at
   him (hop them, or be bumped and lose speed). Nothing there is a surprise: it is all in sight long before he gets there.
   A hop asked for on a ramp (or just before the low one) waits for its top (big air), and a tap just after he rolls off a
   roof still hops: a hair late is not a flip. Nor is a tap with too little air left to go round: he hops as soon as he
   lands (but a second tap while he turns, for a double flip, is his own risk). A box or a tyre he comes down on, or meets
   just after landing, costs him nothing, and a hop over one keeps all his speed. A clean landing keeps most of it (coming
   down level onto a ramp is clean), so who holds GO and lands on his wheels always makes the next gap. And every roof is
   long enough that no hop at top speed takes him over it.
   Halves of the screen: GO on the left, HOP on the right (two fingers at once). Keys: SPACE, ENTER, RIGHT or D go, UP or W hop. */
(function () {
  'use strict';
  const D = window.DDD, W = D.world, AU = D.audio, ctx = D.ctx, M = D.A.meta.bike;
  const { R, SAVE, TAU, clamp, lerp, rand, pick, addBread, stat, say, learned, vibrate, gameOver, tier, extras: moreOn } = D.kit;
  const num = D.shell.num;

  // ---------------------------------------------------------------- numbers
  const GRAV = 950, PUSH = 230, COAST = 260, SLOW = 220;    // falling; speed won by pedalling, and lost when he does not (to a stop); the least he lands with
  const HOPV = 520, LIPHOP = 0.5, LATE = 0.15;              // a hop: off the roof this fast (about 140 high, 1.1 s in the air); at a ramp's top, half that; a tap this long after he rolls off still hops
  const KEEP = 0.9;                                         // a landing keeps at least this much of the speed he left the roof with
  const FLIP = 11, TURN = 16, STOP = 60, SAFE = 0.95;       // a flip turns him at FLIP (once round in 0.57 s); TURN, STOP: how soon he turns to come level; how crooked he may land
  const LEDGE = 46;                                         // this far under the edge of a roof his wheels still get him up
  const HUB = 41, WHEEL = 34, AXLE = 55;                    // the hubs are HUB below his centre of gravity and AXLE from the middle
  const START = 170;
  // n: roofs cleared so far
  const pace = (n) => Math.min(1000, 560 + Math.min(n, 40) * 5 + Math.max(0, n - 40) * 3);   // top speed: it creeps on up, so a run ends
  const ease = (n) => lerp(1.6, 0.9, Math.min(1, n / 40));  // how fast he comes level when he lets go
  // a harder tier is the same town further on: its numbers are those of roof n + HEAD (the first roofs stay as they are)
  const HEAD = [0, 6, 12, 20, 30];
  const climb = (n) => n + HEAD[tier()];

  // ---------------------------------------------------------------- the rooftops
  // a roof is { i, x0, x1, y, line, edges ... }. The line is the way over it: flat, perhaps over a hump, and up a ramp at its end
  // (ramp -1: none, the roof just ends). At the edges it falls away under him: where a wheel goes over the top of the hump, and
  // at the roof's end. Also on a roof: boxes, a tyre that rolls at him when he comes, and birds (pigeons sitting about)
  // a box's width and height; what is left of the speed through one: further on, too little for the next gap without a hop
  // on its ramp
  const BOX = { box: [92, 80], box_small: [70, 58] }, SMASH = 0.45;
  const TR = 45, TS = 0.6, BUMP = 0.4;                      // a tyre's radius (its drawing at TS), and what is left of his speed when it hits him
  const lean = (k) => Math.atan2(M.ramps[k][1], M.ramps[k][0]);
  // how far he flies off ramp k at speed v, down to a roof that is `rise` higher than this one; hop: with a hop off its top
  // (big air). Off the end of a roof that just ends (k -1) he rolls off, or hops off
  function reach(k, v, rise, hop) {
    const a = k < 0 ? 0 : lean(k), up = k < 0 ? 0 : M.ramps[k][1], vy = v * Math.sin(a) + (hop ? HOPV * (k < 0 ? 1 : LIPHOP) : 0);
    return v * Math.cos(a) * (vy + Math.sqrt(vy * vy + 2 * GRAV * (up - rise))) / GRAV;
  }
  function spawn() {
    const last = R.roofs[R.roofs.length - 1], n = last ? last.i + 1 : 0, m = climb(n), hard = clamp((m - 3) / 45, 0, 1);
    const more = moreOn() && n > 0 && m > 3, flatIn = !!last && last.ramp < 0;   // more: the things in the way (on race day: in the later dojos)
    // after a roof that just ends this one is no higher, and close: the gap it leaves takes about two thirds of the top
    // speed (a wheel more than LEDGE under its edge hits the wall)
    const y = !last ? W.DECK : flatIn ? clamp(last.y - rand(0, 120), -170, 70) : clamp(last.y + rand(-130, 80), -110, 70);
    // the speed this gap takes (in truth about a tenth less: the edge forgives). Even at the end it is well under top speed:
    // who holds GO and lands on his wheels always makes it
    const need = pace(m - 1) * lerp(0.68, 0.95, hard);
    const x0 = !last ? -1100 : flatIn ? last.x1 + AXLE + pace(m - 1) * lerp(0.6, 0.78, hard) * Math.sqrt(2 * (LEDGE + last.y - y) / GRAV)
      : last.x1 + reach(last.ramp, need, y - last.y) - 50;
    const hump = n > 0 && m > 4 && !last.hump && Math.random() < 0.4;
    const flat = more && m > 5 && !flatIn && Math.random() < lerp(0.18, 0.32, hard);
    const boxed = more && !flatIn && !hump && Math.random() < lerp(0.3, 0.5, hard);
    // a tyre rolls at him on this roof (not on one that just ends: the hop over it would carry him off the end, short of the next)
    const rolling = more && m > 5 && !boxed && !hump && !flat && Math.random() < lerp(0.3, 0.45, hard);
    // on a tyre's roof a tall ramp: a hop over the tyre comes down on it, never over its top
    const ramp = flat ? -1 : rolling ? pick([1, 2]) : n < 2 ? 0 : n === 2 ? 1 : pick([0, 1, 1, 2, 2]), [len, high] = flat ? [0, 0] : M.ramps[ramp], [half, top] = M.hump, hx = x0 + 480;
    // far: where he comes down here at top speed with a hop (big air off the last ramp, or a hop off the end of a roof that
    // just ends). The roof reaches past it: no hop takes him over it. Boxes: well after where he comes down at top speed,
    // and so far before the ramp (or the end) that a hop over them comes down before it, and one ridden into leaves room for
    // speed enough for a hop off the ramp. A tyre: it waits by the ramp, a second away from where big air brings him down
    const fast = pace(m), roll = lerp(170, 240, hard), far = last ? last.x1 + reach(last.ramp, fast, y - last.y, true) : x0;
    const first = boxed ? last.x1 + reach(last.ramp, pace(m - 1), y - last.y) + 0.6 * fast : 0, back = (flat ? 0 : len) + 0.75 * fast + 170;
    const room = Math.max(far + AXLE + 60, boxed ? first + back + 100 : rolling ? far + 0.8 * (fast + roll) + 90 + len : 0);
    const cols = Math.max(!last ? 11 : hump ? 7 : rolling || boxed ? pick([7, 8]) : pick(hard < 0.5 ? [4, 5] : [3, 4]), Math.ceil((room - x0) / M.col)), x1 = x0 + cols * M.col;
    const line = [[x0, y]].concat(hump ? [[hx - half, y], [hx, y + top], [hx + half, y]] : [], flat ? [[x1, y]] : [[x1 - len, y], [x1, y + high]]);
    // need: about the least speed that gets him over the gap before this roof without a hop (the edge forgives a little)
    const roof = { i: n, x0: x0, x1: x1, y: y, cols: cols, line: line, ramp: ramp, hump: hump && hx, bread: null, boxes: [], birds: [], tyre: null,
      edges: [x1].concat(hump ? [hx - AXLE, hx + AXLE] : []), need: !last ? 0 : flatIn ? pace(m - 1) * lerp(0.6, 0.78, hard) : need * 0.93 };
    // it waits by the ramp, and rolls at him once he is on this roof, from far enough ahead for a hop (v: its speed, rot: how far it has turned)
    if (rolling) roof.tyre = { x: x1 - len - 90, y: y + TR, v: -roll, rot: rand(0, 6), vy: 0, go: false, fall: false, hit: false, over: false };
    if (boxed) {
      const end = x1 - back;
      if (first < end) {
        const at = rand(first, end), two = Math.random() < lerp(0.3, 0.6, hard);
        roof.boxes.push({ x: at, name: two ? 'box' : pick(['box', 'box_small']), hit: false });
        if (two) roof.boxes.push({ x: at + 84, name: 'box_small', hit: false });
      }
    }
    if (n && !rolling && Math.random() < 0.35) {            // pigeons, sitting about; they fly off when he comes
      const at = rand(x0 + 120, x1 - len - 160);
      if (!roof.boxes.some((b) => Math.abs(b.x - at) < 200) && (!hump || Math.abs(at - hx) > half + 90)) {
        for (let k = 0, m = pick([2, 3, 3, 4]); k < m; k++) roof.birds.push({ x: at + k * rand(34, 56), y: y, vx: 0, vy: 0, fly: false, t: rand(0, 3), flip: Math.random() < 0.5 });
      }
    }
    if (last && !flatIn && Math.random() < 0.7) {           // bread in the middle of the jump that leads here
      const v = (need + pace(m - 1)) / 2, a = lean(last.ramp), t = reach(last.ramp, v, y - last.y) / (v * Math.cos(a)) / 2;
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
  // flip: how far he still has to turn over in a flip, since: the time since he hopped
  const bike = {};
  let held = false;                                         // GO is held (by goBy: the fingers, or 'key')
  const goBy = new Set(), HOP_KEYS = { ArrowUp: 1, KeyW: 1 };
  function mount(r, x) {
    Object.assign(bike, { on: r, mid: x, v: 0, vx: 0, vy: 0, w: 0, air: 0, tilt: 0, lift: 0, dip: 0, roll: 0, flip: 0, since: 9, launch: 0, lip: false, ramp: false, landed: 9, buffer: false });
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
    if (b.on.ramp < 0 && b.mid > b.on.x1 - 700) tell('flat', 'NO RAMP THERE!|KEEP PEDALING, OR HOP!');
    b.v += clamp((held ? pace(climb(R.at)) : 0) - b.v, -COAST * h, PUSH * (1 + D.perks.get('push')) * h);   // a rocket pushes harder
    b.roll += b.v / WHEEL * h; b.landed += h;
    b.tilt *= keep; b.lift *= keep;
    const x = b.mid + b.v * Math.cos(s.a) * h, r = b.on, e = r.edges.find((e) => b.mid < e && x >= e);
    if (e === undefined) { b.mid = x; return place(); }
    place();
    const lip = r.ramp >= 0 && e === r.x1, up = lip && b.lip;          // up: HOP was tapped on the ramp, so he hops off its top
    Object.assign(b, { on: null, vx: b.v * Math.cos(s.a), vy: b.v * Math.sin(s.a) + (up ? HOPV * LIPHOP : 0), w: 0, air: 0, flip: 0,
      since: up ? 0 : 9, launch: b.v, lip: false, ramp: lip });
    if (up) hopped(r); else if (b.vy > 100) AU.play('whoosh');
  }
  function hopped(r) {
    const b = bike;
    AU.play('whoosh'); vibrate(10);
    if (r) for (const dx of [-50, 50]) W.part({ name: 'poof', x: b.x + dx, y: stretch(r, b.x + dx).y + 8, vx: dx * 2, vy: 40, g: 0, drag: 3, life: 0.35, sc: 0.4 });
  }
  // HOP: on a roof he hops, as fast as he was going; on a ramp he hops off its top (a smaller push, but it throws him much
  // further); just after he rolls off a roof, he still hops. Later in the air he flips (a second tap while turning: one more
  // after it). A tap right after a hop does nothing, so that a double tap to hop does not flip him
  // soon: so close to a ramp that a hop would sail over its top (only the low one: the others are taller than a hop) and
  // drop him in the gap with no push off it. Then too he hops off its top
  const soon = (r) => (r.ramp === 0 ? Math.max(0, 0.9 * bike.v - M.ramps[0][0]) : 0);
  function hop() {
    const b = bike;
    R.hopT = 0.16;
    if (R.phase !== 'ride') return;
    if (b.on) {
      const r = b.on;
      if (r.ramp >= 0 && b.mid > r.x1 - M.ramps[r.ramp][0] - soon(r)) { b.lip = true; return; }
      const s = seat(r, b.mid);
      place();
      Object.assign(b, { on: null, vx: b.v * Math.cos(s.a), vy: b.v * Math.sin(s.a) + HOPV, w: 0, air: 0, flip: 0, since: 0, launch: b.v, lip: false, ramp: false });
      hopped(r);
    } else if (b.since > 1 && b.air < LATE) {             // a hair late: the hop he meant, as if from the edge
      b.vy += HOPV * (b.ramp ? LIPHOP : 1); b.since = 0;
      hopped(null);
    } else if (b.since > 0.22 && b.flip < TAU) {
      // a flip, if there is time enough to go (nearly) round before he comes near a roof (turned over, a wheel or his head
      // hangs lower than the wheels do level). Too late for that: he hops when he lands. One more while he turns (a double
      // flip) is his own risk
      if (b.flip > 0 || airLeft(WHEEL + AXLE) > (TAU - 0.5) / FLIP) { b.flip += TAU; AU.play('whoosh'); } else b.buffer = true;
    }
  }
  function airLeft(clear) {                                 // about how long until the hubs' middle comes within `clear` of a roof (Infinity: not over one)
    const b = bike, mx = b.x + HUB * Math.sin(b.rot), my = b.y - HUB * Math.cos(b.rot);   // the hubs' middle (past the roof he left)
    for (let t = 0; t < 3; t += 1 / 60) {
      const x = mx + b.vx * t, y = my + b.vy * t - GRAV * t * t / 2, r = roofAt(x);
      if (r && y - clear <= stretch(r, x).y) return t;
      if (y < -400) break;
    }
    return Infinity;
  }
  function fly(h) {
    const b = bike;
    b.air += h; b.since += h; b.landed += h;
    if (b.flip > 0) {                                       // over backwards, all the way round
      const d = Math.min(b.flip, FLIP * h);
      b.rot += d; b.flip -= d;
      b.w = b.flip > 0 ? FLIP : 0;
    } else {                                                // he comes level, slowly
      const off = b.rot - TAU * Math.round(b.rot / TAU), e = ease(climb(R.at)), want = clamp(-4 * off, -e, e);
      b.w += clamp(want - b.w, -STOP * h, TURN * h);
      b.rot += b.w * h;
    }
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
    // how crooked he comes down: against the roof, or against level if that is less (he cannot lean the bike to a ramp, so
    // coming down level onto one is clean)
    let bad = Math.min(Math.abs(off), Math.abs(b.rot - TAU * Math.round(b.rot / TAU)));
    if (bad > SAFE) {
      if (!D.perks.save('helmet', b.x, b.y)) return wipe(r);
      b.rot -= off; off = 0; turns = 0; bad = 0;           // the helmet took the knock: he comes down level, and no flip counts
    }
    // he keeps all his speed coming down on the roof he hopped from (over a box or a tyre), or on a ramp (there is no room
    // there to win any back); at least KEEP of it elsewhere
    const keep = r.i === R.at || s.a > 0.05 ? 1 : KEEP;
    if (r.i !== R.at) R.slowed = null;
    const hit = b.vx * Math.sin(s.a) - b.vy * Math.cos(s.a);
    b.v = Math.max(SLOW, b.vx * Math.cos(s.a) + b.vy * Math.sin(s.a), keep * b.launch) * (1 - 0.5 * clamp((bad - 0.35) / 0.6, 0, 1));
    Object.assign(b, { on: r, mid: mx, tilt: off, dip: clamp(hit / 60, 0, 10), flip: 0, landed: 0 });
    b.lift = my - seat(r, mx).y - AXLE * Math.abs(Math.sin(off));
    place();
    if (hit > 200) { AU.play('thud'); for (const dx of [-70, 0, 70]) W.part({ name: 'poof', x: b.x + dx, y: stretch(r, b.x + dx).y + 8, vx: dx * 2, vy: 50, g: 0, drag: 3, life: 0.4, sc: 0.5 }); }
    score(r.i - R.at, turns);
    R.at = r.i;
    if (b.buffer) { b.buffer = false; hop(); }              // HOP was tapped just before: he hops now
  }
  // the things on the roofs, every step: is he in them, or over them? A box or a tyre in the way costs speed (too much for
  // the next jump, further on); one left behind him while he was in the air is a point. One he comes down on (falling, or
  // just landed) squashes, or bounces off, and costs him nothing
  function things(h) {
    const b = bike, low = b.y - 75, soft = b.landed < 0.35 || !b.on && b.vy < 0;   // low: the bottom of his wheels, about
    for (const r of R.roofs) {
      if (r.x0 > b.x + 900 || r.x1 < b.x - 400) continue;
      for (const o of r.boxes) {
        if (o.hit || o.over) continue;
        const [w, hh] = BOX[o.name];
        if (o.x - b.x < 760) tell('box', 'A BOX! TAP HOP|TO JUMP IT!');
        if (b.x - 60 > o.x + w / 2) { o.over = true; if (!b.on) over(o.x, r.y + hh); continue; }
        if (Math.abs(b.x + 30 - o.x) > w / 2 + 40 || low > r.y + hh) continue;
        o.hit = true;                                       // through it: it bursts, and he loses speed
        if (!soft) { if (b.on) b.v *= SMASH; else b.vx *= (1 + SMASH) / 2; R.slowed = 'box'; }
        stat('boxes', 1);
        AU.play('crack'); vibrate(25);
        for (let k = 0; k < 6; k++) W.part({ name: 'box_bit', x: o.x + rand(-30, 30), y: r.y + hh * rand(0.2, 0.9), vx: rand(60, 380), vy: rand(150, 520), g: 1300, life: 0.9, rot: rand(0, 6), vr: rand(-12, 12), fade: false });
        W.pop(soft ? 'CRUNCH!' : 'SMASH!', o.x + 40, r.y + hh + 130, 54, '#9fd8ff', 0.8);
      }
      const t = r.tyre;
      if (t && t.go && !t.fall && !t.hit && !t.over) {
        if (b.x - 70 > t.x) { t.over = true; if (!b.on) over(t.x, t.y + TR); }
        else if (Math.abs(t.x - b.x) < TR + 46 && low < t.y + TR - 12) {   // it hits him: it bounces off over him, and he loses speed
          Object.assign(t, { hit: true, fall: true, vy: 520, v: soft ? -420 : -260 });
          if (!soft) { if (b.on) { b.v *= BUMP; b.tilt = Math.max(b.tilt, 0.22); } else b.vx *= 0.8; R.slowed = 'tire'; }
          AU.play('bonk'); vibrate(40);
          W.pop(soft ? 'BOING!' : 'BUMP!', t.x, t.y + 130, 56, '#9fd8ff', 0.7);
        }
      }
      for (const o of r.birds) if (!o.fly && Math.abs(o.x - b.x) < 260) {     // off they go
        Object.assign(o, { fly: true, vx: rand(80, 260), vy: rand(380, 560), flip: false });
        if (Math.random() < 0.5) AU.play('flap');
      }
    }
  }
  function over(x, y) {                                     // a box or a tyre left behind under him
    R.score += 1; stat('hops', 1);
    AU.play('pop'); vibrate(10);
    W.pop('OVER! +1', x + 40, y + 120, 54, '#ffd640', 0.8);
  }
  function birds(dt) {                                      // the pigeons fly about, the tyres roll, whatever he does
    for (const r of R.roofs) {
      for (const o of r.birds) {
        o.t += dt;
        if (o.fly) { o.x += o.vx * dt; o.y += o.vy * dt; o.vy += 60 * dt; }
      }
      const t = r.tyre;
      if (!t || t.gone) continue;
      if (!t.go && bike.on === r) {
        Object.assign(t, { go: true, x: Math.min(t.x, bike.x + 1.1 * (bike.v - t.v)) });   // a second or so away
        tell('tyre', 'A TIRE! TAP HOP|TO JUMP IT!');
      }
      if (!t.go) continue;
      t.x += t.v * dt; t.rot += (t.v / TR) * dt;
      if (t.fall) { t.vy -= GRAV * dt; t.y += t.vy * dt; t.gone = t.y < -700; }
      else if (t.x < r.x0 + 20) { t.fall = true; t.vy = 0; }              // off the end of the roof, down among the bins
    }
  }
  function tell(what, text) { if (!R.told[what]) { R.told[what] = true; say(text, 'old_talk', 2); } }   // the first time in a run
  function score(roofs, flips) {
    const n = roofs + 2 * flips;
    if (!n) return;
    R.score += n;
    R.passed += roofs;
    stat('jumps', roofs);
    if (flips) { stat('flips', flips); AU.play('buy'); vibrate(15); W.sparkles(bike.x, bike.y + 60, 8); }
    W.pop(flips ? ['', 'FLIP!', 'DOUBLE FLIP!', 'TRIPLE FLIP!'][Math.min(3, flips)] + ' +' + n : '+' + n, bike.x + 60, bike.y + 170, flips ? 70 : 50, flips ? '#ffd640' : '#9cf27a', 0.9);
    if (!roofs) return;
    if (!SAVE.told.bike && R.passed >= 3) { learned(); say('THAT\'S HOW WE ROLL!|IN THE AIR, TAP HOP TO FLIP!', 'old_cheer', 2.6); }
    else if (R.passed % 15 === 0) say(pick(['FASTER NOW!', 'ROBO-DUCK CAN\'T DO THAT!', 'THAT\'S MY STUDENT!']), 'old_cheer', 1.6);
  }

  // ---------------------------------------------------------------- when it goes wrong
  function crash(back, text, lines) {                       // back: the roof he goes on from after the CONTINUE ad
    Object.assign(R, { phase: 'crash', pt: 0, back: back, failPlayed: false });
    held = false; goBy.clear();
    AU.play('bonk'); vibrate(90);
    W.pop(text, bike.x + 60, bike.y + 150, 84, '#9fd8ff', 0.9);
    say(pick(lines), 'old_sigh', 1.6, 0.8);
  }
  function wipe(r) {                                        // not on his wheels: he and the bike part ways
    const b = bike;
    R.end = 'landing';
    R.duck = { x: b.x, y: b.y + 60, vx: b.vx * 0.45, vy: 330, rot: b.rot % TAU, vr: 7, low: 66, rest: 0 };
    R.wreck = { x: b.x, y: b.y, vx: b.vx, vy: 230, rot: b.rot % TAU, vr: -8, low: 34, rest: Math.PI };
    W.sparkles(b.x, b.y, 8); W.feathers(b.x, b.y + 60, 4);
    crash(r.i, 'OUCH!', ['WHEELS DOWN, KID!', 'THAT WAS YOUR HEAD.', 'AGAIN. AND AGAIN.']);
  }
  function fall(wall) {                                     // between two houses, perhaps off the wall of the next one
    const from = R.roofs.find((o) => o.i === R.at);
    R.end = !from ? 'gap' : from.ramp < 0 ? 'noramp' : R.slowed || 'gap';      // slowed: by a box or a tyre on that roof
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
    R.duck = R.wreck = null; R.down = false; R.slowed = null;
    mount(r, r.x0 + 130);
    bike.v = pace(climb(R.at));
    W.poof(bike.x, bike.y, 8);
    R.phase = 'ready'; R.pt = 0; held = false; goBy.clear();
  }

  // ---------------------------------------------------------------- the run
  function start() {
    Object.assign(R, { phase: 'ready', pt: 0, bike: bike, roofs: [], passed: 0, at: 0, duck: null, down: false, told: {}, slowed: null, hopT: 0 });
    held = false; goBy.clear();
    spawn();
    mount(R.roofs[0], START);
    look();
  }
  // p: where it was pressed and by which finger (the right half of the screen hops), or which key
  const isHop = (p) => (p && p.key !== undefined ? !!HOP_KEYS[p.key] : !!p && typeof p.x === 'number' && p.x > D.W / 2);
  const who = (p) => (p.key !== undefined ? 'key ' + p.key : p.id);
  function down(p) {
    p = p || {};
    if (R.phase === 'ready') { R.phase = 'ride'; AU.play('quack'); }
    if (isHop(p)) return hop();
    goBy.add(who(p)); held = true;
  }
  // a finger lifted lets go of GO if it held it (wherever it is now); a HOP key lifted does nothing. No p: let go of all (a pause)
  function up(p) {
    if (!p) goBy.clear();
    else if (!(p.key !== undefined && HOP_KEYS[p.key])) goBy.delete(who(p));
    held = goBy.size > 0;
  }
  function look() {
    W.follow((R.duck || bike).x, START);
    while (R.roofs[R.roofs.length - 1].x1 < W.vr + 1400) spawn();      // always a next one, and the one after it
    while (R.roofs[0].i < R.at && R.roofs[0].x1 < W.vl - 200) R.roofs.shift();
  }
  function update(dt) {
    const b = bike;
    R.pt += dt;
    if (R.phase === 'ride') {
      for (let t = dt; t > 1e-6 && R.phase === 'ride'; t -= 1 / 120) { const h = Math.min(t, 1 / 120); (b.on ? ride : fly)(h); if (R.phase === 'ride') things(h); }
      for (const p of W.pops) p.x += (b.on ? b.v : b.vx) * dt;         // texts keep up with him
      b.dip *= Math.max(0, 1 - 9 * dt);
      birds(dt);
      if (b.on && b.on.ramp >= 0 && slow()) held ? tell('slow', 'TOO SLOW FOR THAT GAP!|TAP HOP ON THE RAMP!') : tell('slow_go', 'TOO SLOW! HOLD GO,|OR HOP ON THE RAMP!');
      if (b.on && held && b.v > 60 && Math.random() < dt * 9) W.part({ name: 'poof', x: b.x - 70, y: stretch(b.on, b.x - 70).y + 8, vx: -60, vy: 70, g: 0, drag: 3, life: 0.4, sc: 0.3 });
      for (const r of R.roofs) {
        if (r.bread && Math.hypot(r.bread.x - b.x, r.bread.y - b.y - 30) < 105) {
          addBread(1); AU.play('coin'); W.sparkles(r.bread.x, r.bread.y, 6);
          r.bread = null;
        }
      }
    } else if (R.phase === 'crash') {
      wreck(dt);
      birds(dt);
      if (R.pt > 0.5 && !R.failPlayed) { R.failPlayed = true; AU.play('fail'); }
      if (R.pt > 1.9) gameOver();
    }
    R.hopT = Math.max(0, R.hopT - dt);
    look();
  }

  function lesson() {
    if (R.phase === 'ready') return 'LESSON THREE: BIKING.|HOLD GO TO PEDAL, KID!';
    if (R.phase !== 'ride') return null;
    const r = bike.on;
    return r && bike.mid < r.x1 - (r.ramp < 0 ? 0 : M.ramps[r.ramp][0]) ? 'HOLD GO TO PEDAL!|FAST UP THE RAMP!' : 'FLY, KID!|LAND ON YOUR WHEELS!';
  }

  // ---------------------------------------------------------------- drawing
  const odd = (i, c, k) => Math.abs(Math.sin(i * 12.9 + c * 78.2 + k * 37.7) * 4375.8) % 1;     // always the same for the same window
  function scene() {
    const key = W.key('blocks'), m = D.A.meta[key];          // the dojo's own rooftops (its paint)
    W.tile(key, m.y0, 0.55);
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
    if (r.ramp >= 0) W.spr('ramp' + r.ramp, r.x1 - M.ramps[r.ramp][0], r.y);
    for (const o of r.boxes) if (!o.hit) W.spr(o.name, o.x, r.y + 2);
  }
  function drawBike(x, y, rot, roll) {
    const s = W.cam.s;
    ctx.save();
    ctx.translate(W.X(x), W.Y(y)); ctx.rotate(-rot); ctx.scale(s, s);
    for (const e of [-AXLE, AXLE]) D.spr('bike_wheel', e, HUB, 1, 1, roll);
    D.spr('bike_frame', 0, 0);
    ctx.restore();
  }
  const turned = (name, x, y, dir, rot) => D.spr(name, W.X(x), W.Y(y), dir * W.cam.s, W.cam.s, rot || 0);   // dir -1: facing left
  function pigeons() {
    for (const r of R.roofs) {
      for (const o of r.birds) {
        if (!o.fly) { const peck = Math.sin(o.t * 5 + o.x) > 0.7; turned('pigeon_sit', o.x, o.y + 4 + (peck ? -4 : 0), o.flip ? -1 : 1, peck ? (o.flip ? -0.25 : 0.25) : 0); }
        else turned('pigeon_fly' + (1 + (Math.floor(o.t * 14) % 2)), o.x, o.y + 40, 1);
      }
      if (r.tyre && !r.tyre.gone) W.spr('junk_tyre', r.tyre.x, r.tyre.y, TS, r.tyre.rot);
    }
  }
  // too slow for the gap ahead (the next roof's need): an arrow bobs where a hop gets him over it, the top of the ramp or the
  // end of the roof. And while he is new to it, an arrow over each box and tyre coming
  function slow() {
    const b = bike, r = b.on, n = r && R.roofs.find((o) => o.i === r.i + 1), d = r && r.x1 - b.mid;
    if (!n || d > 900 || b.lip) return null;
    const v = held ? Math.min(pace(climb(R.at)), Math.sqrt(b.v * b.v + 2 * PUSH * d)) : Math.sqrt(Math.max(0, b.v * b.v - 2 * COAST * d));
    if (v >= n.need) return null;
    if (r.ramp < 0) return [r.x1 - 60, r.y];
    const [len, high] = M.ramps[r.ramp];
    return [r.x1 - len / 2, r.y + high / 2];
  }
  function arrows() {
    if (R.phase !== 'ride') return;
    const b = bike, bob = Math.abs(Math.sin(D.t * 5)) * 16, gap = slow();
    if (gap) W.spr('ic_up', gap[0], gap[1] + 90 + bob, 1.1);
    if (num('hops') >= 4) return;
    for (const r of R.roofs) {
      if (r.x0 > b.x + 1100 || r.x1 < b.x) continue;
      const at = r.boxes.filter((o) => !o.hit && !o.over && o.x > b.x).map((o) => [o.x, r.y + BOX[o.name][1]]);
      if (r.tyre && r.tyre.go && !r.tyre.fall && !r.tyre.hit && !r.tyre.over) at.push([r.tyre.x, r.tyre.y + TR]);
      for (const [x, y] of at.slice(0, 1)) W.spr('ic_up', x, y + 70 + bob, 1);
    }
  }
  function world() {
    const b = bike, c = Math.cos(b.rot), s = Math.sin(b.rot), up = M.up - (b.dip || 0);
    pigeons();
    arrows();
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
  // the two buttons in the bottom corners: GO (the left half of the screen) and HOP (the right half), and their keys on a
  // computer. Before the first press a hand shows where to hold
  const PAD = { w: 280, h: 150, m: 36 };
  const padX = (right) => { const w = Math.min(PAD.w, D.W * 0.26); return right ? D.W - PAD.m - w / 2 : PAD.m + w / 2; };
  function pad(right, color, icon, label, keys, on) {
    const w = Math.min(PAD.w, D.W * 0.26), h = PAD.h, x = padX(right), y = D.H - PAD.m - h / 2, k = h / 112;
    ctx.save();
    ctx.globalAlpha = 0.92;
    D.nine('btn_' + color + '_' + (on ? 'pressed' : 'normal'), x - w / 2, y - h / 2, w, h, Math.min(1, k));
    const cy = y - 6 * k + (on ? 7 * k : 0), size = 54, tw = D.textW(label, size), iw = 64, gap = 12, x0 = x - (tw + iw + gap) / 2;
    D.spr('ic_' + icon, x0 + iw / 2, cy, 1.15);
    D.text(label, x0 + iw + gap + tw / 2, cy, size, '#ffffff');
    if (D.ptr.mouse) D.text(keys, x, y - h / 2 - 28, 30, '#ffffff');
    ctx.restore();
  }
  function hud() {
    if (R.phase !== 'ready' && R.phase !== 'ride') return;
    pad(false, 'green', 'play', 'GO', 'SPACE / D', held);
    pad(true, 'orange', 'up', 'HOP', 'UP / W', R.hopT > 0);
    if (R.phase !== 'ready') return;
    const press = (Math.sin(D.t * 6) + 1) / 2;
    D.spr('ic_hand', padX(false) + 40, D.H - PAD.m - PAD.h / 2 + 40 + press * 14, 1.1 - press * 0.12);
  }

  D.addGame({
    id: 'bike', name: 'BIKE', icon: 'bike', over: 'CRASH!',
    need: { stat: 'swim_best', n: 5, text: 'SCORE 5|IN SWIM' },
    view: { l: -230, r: 870, t: 690, b: -330 }, sayAbove: 480,
    multi: true, pads: true,                                // two fingers at once; its buttons sit at the bottom of the screen
    stats: { jumps: 'ROOFS JUMPED', flips: 'FLIPS', hops: 'BOXES AND TIRES HOPPED', boxes: 'BOXES SMASHED' },
    how: [['ic_play', 'HOLD GO TO PEDAL'], ['ic_up', 'HOP ON A RAMP: BIG AIR'], ['bike_wheel', 'LAND ON YOUR WHEELS'], ['ic_retry', 'TAP HOP IN THE AIR TO FLIP'],
      ['box', 'HOP BOXES: THEY SLOW YOU', 0.55, 22], ['junk_tyre', 'HOP THE TIRES TOO', 0.42]],
    lesson: lesson, scene: scene,
    start: start, revive: revive, down: down, up: up, update: update, world: world, hud: hud,
    idle: wreck,
    pause: () => up(),
  });
})();

/* Duck Dunk Diving - lesson two: swimming. Hold to dive, let go to float up, dodge the junk in the old pool.
   Let go when he is deep and he shoots up fast enough to leap over a crate. Further on the pool comes in stretches,
   each with its own trouble: fish that swim at him, jellies that reach for his way, anchors that drop as he comes and
   bubbles that push him up. A ring on the way scores 2 more. */
(function () {
  'use strict';
  const D = window.DDD, W = D.world, AU = D.audio;
  const { R, SAVE, TAU, clamp, lerp, rand, pick, addBread, stat, say, learned, vibrate, gameOver, tier, extras } = D.kit;

  // ---------------------------------------------------------------- numbers
  const FLOOR = -560, DEEP = FLOOR + 58, TOP = 14;          // the pool's floor, the lowest and the resting height of the duck
  const PULL = 2200, DRAG = 3.2, GRAV = 1500;               // water pulls him down (held) or up, the air only down
  const CRATE = 130, START = 170;                           // how far apart stacked crates float; where he starts
  // n: things passed so far. From EXPERT on (FAST) it goes quicker still, past where a run stops speeding up (n 40)
  const FAST = [1, 1, 1.05, 1.075, 1.1];
  const pace = (n) => (320 + Math.min(n, 40) * 6) * FAST[tier()];            // speed
  const beat = (n) => lerp(1.9, 1.3, Math.min(1, n / 40)) / FAST[tier()];  // seconds from one thing to the next
  // a harder tier is the same pool further in: its numbers are those of n + HEAD things passed (its stretches come as ever)
  const HEAD = [0, 6, 14, 22, 30];
  const climb = (n) => n + HEAD[tier()];
  // the stretches of the pool: from the 5th thing on, 8 things each, in a new order every run, then all of it mixed.
  // Never on race day
  const ZONE0 = 5, ZLEN = 8, KINDS = ['fish', 'jelly', 'anchor', 'vent'];
  // the coach calls out each stretch as it comes
  const ZONES = { fish: 'FISH CROSSING!|THEY SWIM AT YOU!', jelly: 'JELLY JAM!|THEY REACH FOR YOU!', anchor: 'ANCHORS AWAY!|THEY DROP. GO UNDER!',
    vent: 'BUBBLE ALLEY!|THEY PUSH YOU UP!', mix: 'THE DEEP END!|A BIT OF EVERYTHING!' };
  const VENT = 1300, VENTW = 56;                            // how hard a vent's bubbles push him up, and how wide they rise
  const RING = 56, RSC = 0.85;                              // how near a ring's middle counts as through; its size

  // ---------------------------------------------------------------- the junk
  // a thing is { x, parts, lane, bread ... }; a part is a box (half sizes hw, hh) with corners rounded by r, at (x, y) in the water.
  // `sway` lets it bob. Every thing leaves a free lane that the duck can reach from the last one, and bread marks it.
  const crate = (k) => ({ name: 'crate', y: -CRATE * k, hw: 56, hh: 54, r: 6, sway: 5 });
  const pipe = (top) => ({ name: 'pipe', y: (top + FLOOR) / 2, hw: 42, hh: (top - FLOOR) / 2, r: 4 });
  const under = (k) => 8 - CRATE * (k - 0.5);               // where a stack of k crates ends
  // what lives in the stretches. A fish swims at him `run` times as fast as the pool goes by; a jelly (its bell and
  // tentacles, drawn 22 higher) reaches up to 2 x `reach` away from its place and back; an anchor drops `drop` onto its
  // place, and its chain shuts the way along the top. Each moves with how far off he is, not with the clock: as he gets
  // there it is where his way needs it
  const fish = (y, run) => ({ name: 'fish', y: y, hw: 30, hh: 14, r: 18, sway: 5, run: run });
  const jelly = (y, reach) => ({ name: 'jelly', y: y, hw: 22, hh: 52, r: 26, reach: reach });
  const anchor = (ring, drop) => [{ name: 'chain', y: ring + 560, hw: 8, hh: 600, r: 4, drop: drop },
    { name: 'anchor', y: ring - 100, hw: 50, hh: 50, r: 12, drop: drop }];
  const FISH = [-46, FLOOR + 50], JELLY = [-90, FLOOR + 92];   // the highest and lowest each keeps to, under the surface
  function spawn() {
    const n = R.made++, m = climb(n), v = pace(m), len = Math.max(480, v * beat(m)), t = (len - 260) / v / 2, reach = 0.7 * PULL * t * t;
    const lo = Math.max(DEEP + 20, R.lane - reach), hi = Math.min(-30, R.lane + reach);
    const hard = clamp((m - 10) / 30, 0, 1), thing = { x: R.nextX, parts: [], ph: rand(0, TAU), near: 999, passed: false };
    const z = stretch(n), kind = z === 'mix' ? pick(KINDS) : z;
    if (z && (n - ZONE0) % ZLEN === 0 && (z !== 'mix' || n === ZONE0 + ZLEN * KINDS.length)) thing.banner = z;
    let open = kind && kind !== 'vent' && Math.random() < 0.6 ? creature(kind, thing.parts, m, lo, hi, hard) : null;
    if (open === null) open = junk(thing.parts, m, lo, hi, hard);
    R.open = open;
    thing.lane = R.lane;
    thing.bread = Math.random() < 0.7;
    if (kind === 'vent' && R.lane < -170 && Math.random() < 0.8) {   // bubbles rising just before it, while he must stay low
      R.vents.push({ x: thing.x - rand(200, 250) });
    }
    if (z && Math.random() < 0.22) thing.ring = { x: thing.x - 140, y: R.lane, done: false };
    R.junk.push(thing);
    R.nextX += len;
  }
  function stretch(n) {                                     // what this part of the pool brings, if anything new
    if (!extras() || n < ZONE0) return null;              // race day: in the later dojos
    const i = Math.floor((n - ZONE0) / ZLEN);
    return i < R.zones.length ? R.zones[i] : 'mix';
  }
  // the old pool's junk; returns whether it leaves the surface free
  function junk(P, n, lo, hi, hard) {
    // two things in a row never leave the surface free, or he could just float along. The first three teach: down, up, down
    const open = n < 3 ? n === 1 : !R.open && Math.random() < 0.5;
    if (!open) {
      const gap = Math.max(165, 266 - n * 1.6), fits = [1, 2].filter((k) => under(k) - gap / 2 >= lo && under(k) - gap / 2 <= hi);
      if (n >= 10 && fits.length && Math.random() < lerp(0.35, 0.7, hard)) {       // crates above, a pipe below
        const k = pick(fits);
        R.lane = under(k) - gap / 2;
        for (let i = 0; i < k; i++) P.push(crate(i));
        P.push(pipe(under(k) - gap));
      } else {                                              // crates: dive under them
        const k = n > 2 && under(2) - 84 > lo && Math.random() < 0.4 ? 2 : 1, top = Math.min(hi, under(k) - 84);
        R.lane = rand(Math.max(lo, top - 160), top);
        for (let i = 0; i < k; i++) P.push(crate(i));
      }
    } else if (n < 3 || Math.random() < 0.4) {              // a pipe: stay above it
      R.lane = rand(Math.min(hi, Math.max(lo, -380)), hi);
      P.push(pipe(R.lane - rand(90, 130)));
    } else {                                                // a tyre or a drifting bag: over or under it
      const bag = n >= 6 && Math.random() < 0.5, off = bag ? rand(190, 220) : rand(155, 185);
      R.lane = rand(lo, hi);
      const y = R.lane - off < DEEP || (R.lane + off < -110 && Math.random() < 0.5) ? R.lane + off : R.lane - off;
      P.push(bag ? { name: 'bag', y: y, hw: 0, hh: 16, r: 48, sway: 55 } : { name: 'tyre', y: y, hw: 0, hh: 0, r: 64, sway: 8 });
    }
    return open;
  }
  // a stretch's own trouble in place of the junk; returns whether it leaves the surface free, or null where it does not fit
  function creature(kind, P, n, lo, hi, hard) {
    if (kind === 'anchor') {                                // under it, deep: it starts with its flukes out of the water
      const top = Math.min(hi, -270);
      if (top < lo) return null;
      R.lane = rand(Math.max(lo, top - 200), top);
      const ring = R.lane + rand(262, 290);
      P.push(...anchor(ring, Math.max(220, TOP + 60 - (ring - 162))));
      return false;
    }
    const F = kind === 'fish', box = F ? FISH : JELLY, run = () => rand(0.3, lerp(0.5, 0.75, hard));
    const make = (y, s) => (F ? fish(y, run()) : jelly(y, s * rand(40, 60)));
    // how far above or below his way its middle is
    const up = () => (F ? rand(150, 168) : rand(174, 190)), dn = () => (F ? rand(130, 146) : rand(152, 166));
    if (R.open) {                                           // the last one left the surface free: crates on top, it below
      const k = n > 8 && Math.random() < 0.35 ? 2 : 1, d = dn();
      const top = Math.min(hi, under(k) - 84), bot = Math.max(lo, box[1] + d);
      if (top < bot) return null;
      R.lane = rand(Math.max(bot, top - 160), top);
      for (let i = 0; i < k; i++) P.push(crate(i));
      P.push(make(R.lane - d, -1));
      return false;
    }
    if (n > 12 && Math.random() < 0.45) {                   // two, with his way between them
      const u = up(), d = dn(), a = Math.max(lo, box[1] + d), b = Math.min(hi, box[0] - u);
      if (a <= b) {
        R.lane = rand(a, b);
        P.push(make(R.lane + u, 1), make(R.lane - d, -1));
        return true;
      }
    }
    R.lane = rand(lo, hi);                                  // one, over or under his way
    const u = up(), d = dn(), canUp = R.lane + u <= box[0], canDn = R.lane - d >= box[1];
    if (!canUp && !canDn) return null;
    const above = canUp && (!canDn || Math.random() < 0.5);
    P.push(above ? make(R.lane + u, 1) : make(R.lane - d, -1));
    return true;
  }
  // where a part is now: fish swim at him, jellies reach out, anchors drop, all as he comes (see above)
  const away = (o) => o.x - R.far;
  const partX = (o, p) => (p.run ? o.x + p.run * away(o) : o.x);
  function partY(o, p) {
    let y = p.y + (p.sway ? Math.sin(D.t * 1.7 + o.ph) * p.sway : 0);
    if (p.reach) y = clamp(y + p.reach * (1 - Math.cos(away(o) / 200)), JELLY[1], JELLY[0]);
    if (p.drop) { const d = away(o), k = clamp(d > 0 ? d / 650 : -d / 900, 0, 1); y += p.drop * k * k * (3 - 2 * k); }
    return y;
  }
  // the gap between the duck (a circle for his body, one for his head) and a thing; below 0 they touch. nearest: its part
  // that comes closest
  function gaps(o) {
    const c = Math.cos(duck.rot), s = Math.sin(duck.rot), k = 1 - D.perks.get('slim');   // a swim cap makes him slimmer
    let g = 999, near = null;
    for (const p of o.parts) {
      const px = partX(o, p), py = partY(o, p);
      for (const [x, y, r] of [[duck.x, duck.y, 32 * k], [duck.x + 44 * c + 26 * s, duck.y + 26 * c - 44 * s, 24 * k]]) {
        const d = Math.hypot(Math.max(0, Math.abs(x - px) - p.hw), Math.max(0, Math.abs(y - py) - p.hh)) - p.r - r;
        if (d < g) { g = d; near = p; }
      }
    }
    return { g: g, near: near };
  }
  const gapTo = (o) => gaps(o).g;

  // ---------------------------------------------------------------- the swim
  const duck = { x: 0, y: 0, vx: 0, vy: 0, rot: 0, pose: 'swim1' };
  let held = false;
  function start() {
    Object.assign(duck, { x: START, y: TOP, vx: 0, vy: 0, rot: 0 });
    Object.assign(R, { phase: 'ready', pt: 0, duck: duck, junk: [], made: 0, passed: 0, lane: -30, open: true, nextX: duck.x + 900, failPlayed: false,
      far: duck.x, vents: [], told: {}, zones: KINDS.slice().sort(() => Math.random() - 0.5) });
    held = false;
    look();
  }
  function revive() {                                       // up on the surface again, with room to get going
    R.junk = R.junk.filter((o) => o.x > duck.x + 800);
    R.vents = R.vents.filter((v) => v.x > duck.x + 800);
    Object.assign(duck, { y: TOP, vx: 0, vy: 0, rot: 0 });
    R.far = duck.x;
    W.poof(duck.x, duck.y + 20, 8);
    R.phase = 'ready'; R.pt = 0; held = false;
  }
  function down() {
    held = true;
    if (R.phase === 'ready') { R.phase = 'swim'; AU.play('quack'); }
  }
  function up() { held = false; }
  function look() {
    W.follow(duck.x, START);
    while (R.nextX < W.vr + 900) spawn();                   // further than any two are apart: there is always a next one
    while (R.junk.length && R.junk[0].x < W.vl - 150) R.junk.shift();
    while (R.vents.length && R.vents[0].x < W.vl - 200) R.vents.shift();
  }
  function move(h) {
    const wet = duck.y < TOP;
    duck.vy += (wet ? (held ? -PULL : PULL) - DRAG * duck.vy : held ? -GRAV - PULL * 0.5 : -GRAV) * h;
    if (wet) for (const v of R.vents) if (Math.abs(duck.x - v.x) < VENTW) duck.vy += VENT * h;   // in the bubbles
    duck.x += duck.vx * h;
    duck.y += duck.vy * h;
    if (duck.y < DEEP) { duck.y = DEEP; duck.vy = Math.max(0, duck.vy); }          // the floor is soft: he glides along it
    if (wet !== duck.y < TOP) {                             // through the surface
      if (Math.abs(duck.vy) > 260) { W.splash(duck.x, 0.3 + Math.abs(duck.vy) / 2000); AU.play('dip'); }
      if (!wet && !held) duck.vy *= 0.4;                    // it catches him, or he would bob like a cork
    }
  }
  function swim(h) {
    duck.vx += (pace(climb(R.passed)) - duck.vx) * Math.min(1, 4 * h);
    move(h);
    R.far = duck.x;
    for (const o of R.junk) {
      const g = o.ring;
      if (g && !g.done && duck.x >= g.x) {                  // through the ring, or past it
        g.done = true;
        if (Math.abs(duck.y - g.y) < RING) {
          R.score += 2; stat('rings', 1);
          AU.play('coin'); vibrate(15); W.sparkles(g.x, g.y, 8);
          W.pop('RING! +2', duck.x + 40, Math.max(duck.y, -60) + 150, 60, '#ffd640', 0.8);
        }
      }
      if (o.bread && Math.abs(o.x - duck.x) < 74 && Math.abs(o.lane - duck.y) < 74) {
        addBread(1); AU.play('coin'); W.sparkles(o.x, o.lane, 6);
        o.bread = false;
      }
      if (o.passed) continue;
      if (Math.abs(o.x - duck.x) < 200) o.near = Math.min(o.near, gapTo(o));
      if (o.near <= 0) {
        if (!D.perks.save('snorkel', duck.x, duck.y)) { const p = gaps(o).near; R.end = p ? (p.name === 'chain' ? 'anchor' : p.name) : 'junk'; return bonk(); }
        o.passed = true; R.passed++;                       // the snorkel took that one: no points for it
        continue;
      }
      if (duck.x > o.x + 130) pass(o);
    }
  }
  function pass(o) {
    const close = o.near < 18;
    o.passed = true;
    R.passed++;
    R.score += close ? 2 : 1;
    stat('dodges', 1);
    if (close) { stat('close', 1); AU.play('flap'); vibrate(15); }
    W.pop(close ? 'CLOSE! +2' : '+1', duck.x + 40, Math.max(duck.y, -60) + 110, close ? 64 : 50, close ? '#ffd640' : '#9cf27a', 0.8);
    if (!SAVE.told.swim && R.passed === 3) { learned(); say('LIKE A FISH, KID!', 'old_cheer', 2); }
    else if (R.passed % 15 === 0) say(pick(['FASTER NOW!', 'KEEP PADDLING!', 'THAT\'S MY STUDENT!']), 'old_cheer', 1.6);
  }
  function bonk() {
    Object.assign(R, { phase: 'bonk', pt: 0, failPlayed: false });
    duck.vx = -260;
    AU.play('bonk'); vibrate(90);
    W.sparkles(duck.x + 50, duck.y + 20, 8);
    W.pop('BONK!', duck.x + 60, duck.y + 130, 84, '#9fd8ff', 0.9);
    say(pick(['EYES OPEN, KID!', 'THAT POOL NEEDS A CLEAN.', 'AGAIN. AND AGAIN.']), 'old_sigh', 1.6, 0.8);
  }
  // knocked out: he drifts up and bobs on the surface, dizzy
  function drift(dt) {
    held = false;
    duck.vx *= Math.max(0, 1 - 5 * dt);
    move(dt);
    duck.pose = 'wet';
    duck.rot = Math.sin(D.t * 2.4) * 0.16;
  }
  // what comes into view: a new stretch (the coach calls it out), the first ring of a run, an anchor's splash
  function news() {
    for (const o of R.junk) {
      if (o.x > duck.x + 700) break;
      const a = o.parts[1];
      if (a && a.name === 'anchor' && !o.wet && partY(o, a) - 62 < 0) { o.wet = true; W.splash(o.x, 0.9); AU.play('dip'); }
      if (R.phase !== 'swim') continue;
      if (o.banner) { say(ZONES[o.banner], 'old_talk', 2.4); AU.play('whoosh'); R.hush = D.t + 2.6; o.banner = null; }
      else if (o.ring && !R.told.ring && !(D.t < R.hush)) { R.told.ring = true; say('SWIM THROUGH RINGS|FOR 2 MORE!', 'old_talk', 2.2); }
    }
  }
  function bubbles(dt) {                                    // rising from the vents in view
    for (const v of R.vents) {
      if (v.x < W.vl - 100 || v.x > W.vr + 100) continue;
      if (Math.random() < dt * 24) W.part({ name: 'bubble', x: v.x + rand(-0.8, 0.8) * VENTW, y: FLOOR + 40, vy: rand(240, 320), g: -120, life: 1.25, sc: rand(0.45, 1) });
    }
  }
  function update(dt) {
    R.pt += dt;
    if (R.phase === 'ready') {
      duck.y = TOP + Math.sin(D.t * 3) * 4;
      duck.pose = 'swim' + (1 + Math.floor(D.t * 3) % 2);
    } else if (R.phase === 'swim') {
      for (let t = dt; t > 1e-6 && R.phase === 'swim'; t -= 1 / 120) swim(Math.min(t, 1 / 120));
      for (const p of W.pops) p.x += duck.vx * dt;          // texts keep up with him
      const air = duck.y > TOP + 30;
      duck.pose = air ? ['flap_up', 'flap_mid', 'flap_down'][Math.floor(D.t * 15) % 3] : 'swim' + (1 + Math.floor(D.t * 7) % 2);
      duck.rot += (clamp(-duck.vy / 900, -0.55, 0.55) - duck.rot) * Math.min(1, 12 * dt);
      if (duck.y < -40 && Math.random() < dt * 9) W.part({ name: 'bubble', x: duck.x - 50, y: duck.y + rand(0, 30), vy: 70, g: -120, life: 0.8, sc: rand(0.4, 0.8) });
    } else if (R.phase === 'bonk') {
      drift(dt);
      R.far += pace(climb(R.passed)) * dt;                  // the fish swim on
      if (R.pt > 0.5 && !R.failPlayed) { R.failPlayed = true; AU.play('fail'); }
      if (R.pt > 1.9) gameOver();
    }
    news();
    bubbles(dt);
    look();
  }

  // the first swim: a tip for the next thing, which is a crate, a pipe or a crate (see spawn)
  function lesson() {
    if (R.phase === 'ready') return 'LESSON TWO: SWIMMING.|HOLD TO DIVE, KID!';
    if (R.phase !== 'swim') return null;
    const p = R.junk.find((o) => !o.passed).parts[0];
    if (p.name === 'crate' && duck.y > p.y - 110) return 'HOLD TO DIVE!';
    if (p.name === 'pipe' && duck.y < p.y + p.hh + 50) return 'LET GO TO FLOAT UP!';
    return 'GOOD! JUST LIKE THAT.';
  }

  // ---------------------------------------------------------------- drawing
  function drawPart(o, p) {
    const y = partY(o, p), s = W.cam.s;
    if (p.name === 'fish') return W.spr('fish' + (1 + Math.floor(D.t * 6 + o.ph) % 2), partX(o, p), y, 1);
    if (p.name === 'jelly') return W.spr('jelly' + (1 + Math.floor(D.t * 3 + o.ph) % 2), o.x, y + 22, 1, Math.sin(D.t * 1.5 + o.ph) * 0.06);
    if (p.name === 'anchor') return W.spr('anchor', o.x, y + 100, 1, Math.sin(D.t * 1.1 + o.ph) * 0.04);
    if (p.name === 'chain') {                               // links from the anchor's ring up out of view
      for (let cy = y - 560 + 70; cy - 66 < W.vt; cy += 66) W.spr('chain', o.x, cy, 1);
      return;
    }
    if (p.name !== 'pipe') return W.spr('junk_' + p.name, o.x, y, 1, p.name === 'tyre' ? D.t * 0.4 + o.ph : p.sway ? Math.sin(D.t * 1.3 + o.ph) * 0.05 : 0);
    const top = y + p.hh;                                   // the pipe's end is drawn once, its shaft stretched down to the floor
    D.nine('junk_pipe', W.X(o.x - 60), W.Y(top + 2), 120 * s, (top + 2 - FLOOR) * s, s);
  }
  function world() {
    for (const v of R.vents) W.spr('vent', v.x, FLOOR + 4, 1);
    for (const o of R.junk) {
      o.parts.forEach((p) => drawPart(o, p));
      if (o.ring) W.spr('hoop_back', o.ring.x, o.ring.y, RSC);
      if (o.bread) W.spr('bread', o.x, o.lane + Math.sin(D.t * 3 + o.ph) * 8, 1, Math.sin(D.t * 2 + o.ph) * 0.2);
    }
    W.drawDuck(duck.x, duck.y, duck.pose, duck.rot, SAVE.wear);
    for (const o of R.junk) if (o.ring) W.spr('hoop_front', o.ring.x, o.ring.y, RSC);   // he swims through it
  }
  function hud() {
    if (R.phase !== 'ready') return;
    const press = (Math.sin(D.t * 6) + 1) / 2;
    D.spr('ic_hand', W.X(duck.x + 20), W.Y(duck.y - 130) + press * 14, 1.1 - press * 0.12);
  }

  D.addGame({
    id: 'swim', name: 'SWIM', icon: 'swim', over: 'BONK!',
    need: { stat: 'dive_best', n: 3, text: 'SCORE 3|IN DIVE' },
    view: { l: -200, r: 660, t: 640, b: -620 },
    stats: { dodges: 'JUNK DODGED', close: 'CLOSE CALLS', rings: 'RINGS' },
    how: [['ic_hand', 'HOLD TO DIVE'], ['ic_swim', 'LET GO TO FLOAT UP'], ['junk_crate', 'DODGE THE JUNK', 0.45], ['ic_star', 'CLOSE CALLS SCORE 2'],
      ['bread', 'BREAD SHOWS THE WAY'], ['fish1', 'FISH AND JELLIES MOVE', 0.55], ['anchor', 'ANCHORS DROP: GO UNDER', 0.4]],
    lesson: lesson,
    start: start, revive: revive, down: down, up: up, update: update, world: world, hud: hud,
    idle: drift,
    pause: up,
    test: { spawn: spawn, gapTo: gapTo, partX: partX, partY: partY },
  });
})();

/* Duck Dunk Diving - lesson two: swimming. Hold to dive, let go to float up, dodge the junk in the old pool.
   Let go when he is deep and he shoots up fast enough to leap over a crate. */
(function () {
  'use strict';
  const D = window.DDD, W = D.world, AU = D.audio;
  const { R, SAVE, TAU, clamp, lerp, rand, pick, addBread, stat, say, learned, vibrate, gameOver } = D.kit;

  // ---------------------------------------------------------------- numbers
  const FLOOR = -560, DEEP = FLOOR + 58, TOP = 14;          // the pool's floor, the lowest and the resting height of the duck
  const PULL = 2200, DRAG = 3.2, GRAV = 1500;               // water pulls him down (held) or up, the air only down
  const CRATE = 130, START = 170;                           // how far apart stacked crates float; where he starts
  // n: things passed so far
  const pace = (n) => 320 + Math.min(n, 40) * 6;            // speed
  const beat = (n) => lerp(1.9, 1.3, Math.min(1, n / 40));  // seconds from one thing to the next

  // ---------------------------------------------------------------- the junk
  // a thing is { x, parts, lane, bread ... }; a part is a box (half sizes hw, hh) with corners rounded by r, at (x, y) in the water.
  // `sway` lets it bob. Every thing leaves a free lane that the duck can reach from the last one, and bread marks it.
  const crate = (k) => ({ name: 'crate', y: -CRATE * k, hw: 56, hh: 54, r: 6, sway: 5 });
  const pipe = (top) => ({ name: 'pipe', y: (top + FLOOR) / 2, hw: 42, hh: (top - FLOOR) / 2, r: 4 });
  const under = (k) => 8 - CRATE * (k - 0.5);               // where a stack of k crates ends
  function spawn() {
    const n = R.made++, v = pace(n), len = Math.max(480, v * beat(n)), t = (len - 260) / v / 2, reach = 0.7 * PULL * t * t;
    const lo = Math.max(DEEP + 20, R.lane - reach), hi = Math.min(-30, R.lane + reach);
    const hard = clamp((n - 10) / 30, 0, 1), thing = { x: R.nextX, parts: [], ph: rand(0, TAU), near: 999, passed: false };
    // two things in a row never leave the surface free, or he could just float along. The first three teach: down, up, down
    const open = n < 3 ? n === 1 : !R.open && Math.random() < 0.5;
    if (!open) {
      const gap = Math.max(165, 266 - n * 1.6), fits = [1, 2].filter((k) => under(k) - gap / 2 >= lo && under(k) - gap / 2 <= hi);
      if (n >= 10 && fits.length && Math.random() < lerp(0.35, 0.7, hard)) {       // crates above, a pipe below
        const k = pick(fits);
        R.lane = under(k) - gap / 2;
        for (let i = 0; i < k; i++) thing.parts.push(crate(i));
        thing.parts.push(pipe(under(k) - gap));
      } else {                                              // crates: dive under them
        const k = n > 2 && under(2) - 84 > lo && Math.random() < 0.4 ? 2 : 1, top = Math.min(hi, under(k) - 84);
        R.lane = rand(Math.max(lo, top - 160), top);
        for (let i = 0; i < k; i++) thing.parts.push(crate(i));
      }
    } else if (n < 3 || Math.random() < 0.4) {              // a pipe: stay above it
      R.lane = rand(Math.min(hi, Math.max(lo, -380)), hi);
      thing.parts.push(pipe(R.lane - rand(90, 130)));
    } else {                                                // a tyre or a drifting bag: over or under it
      const bag = n >= 6 && Math.random() < 0.5, off = bag ? rand(190, 220) : rand(155, 185);
      R.lane = rand(lo, hi);
      const y = R.lane - off < DEEP || (R.lane + off < -110 && Math.random() < 0.5) ? R.lane + off : R.lane - off;
      thing.parts.push(bag ? { name: 'bag', y: y, hw: 0, hh: 16, r: 48, sway: 55 } : { name: 'tyre', y: y, hw: 0, hh: 0, r: 64, sway: 8 });
    }
    R.open = open;
    thing.lane = R.lane;
    thing.bread = Math.random() < 0.7;
    R.junk.push(thing);
    R.nextX += len;
  }
  const partY = (o, p) => p.y + (p.sway ? Math.sin(D.t * 1.7 + o.ph) * p.sway : 0);
  // the gap between the duck (a circle for his body, one for his head) and a thing; below 0 they touch
  function gapTo(o) {
    const c = Math.cos(duck.rot), s = Math.sin(duck.rot), k = 1 - D.perks.get('slim');   // a swim cap makes him slimmer
    let g = 999;
    for (const p of o.parts) {
      for (const [x, y, r] of [[duck.x, duck.y, 32 * k], [duck.x + 44 * c + 26 * s, duck.y + 26 * c - 44 * s, 24 * k]]) {
        g = Math.min(g, Math.hypot(Math.max(0, Math.abs(x - o.x) - p.hw), Math.max(0, Math.abs(y - partY(o, p)) - p.hh)) - p.r - r);
      }
    }
    return g;
  }

  // ---------------------------------------------------------------- the swim
  const duck = { x: 0, y: 0, vx: 0, vy: 0, rot: 0, pose: 'swim1' };
  let held = false;
  function start() {
    Object.assign(duck, { x: START, y: TOP, vx: 0, vy: 0, rot: 0 });
    Object.assign(R, { phase: 'ready', pt: 0, duck: duck, junk: [], made: 0, passed: 0, lane: -30, open: true, nextX: duck.x + 900, failPlayed: false });
    held = false;
    look();
  }
  function revive() {                                       // up on the surface again, with room to get going
    R.junk = R.junk.filter((o) => o.x > duck.x + 800);
    Object.assign(duck, { y: TOP, vx: 0, vy: 0, rot: 0 });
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
  }
  function move(h) {
    const wet = duck.y < TOP;
    duck.vy += (wet ? (held ? -PULL : PULL) - DRAG * duck.vy : held ? -GRAV - PULL * 0.5 : -GRAV) * h;
    duck.x += duck.vx * h;
    duck.y += duck.vy * h;
    if (duck.y < DEEP) { duck.y = DEEP; duck.vy = Math.max(0, duck.vy); }          // the floor is soft: he glides along it
    if (wet !== duck.y < TOP) {                             // through the surface
      if (Math.abs(duck.vy) > 260) { W.splash(duck.x, 0.3 + Math.abs(duck.vy) / 2000); AU.play('dip'); }
      if (!wet && !held) duck.vy *= 0.4;                    // it catches him, or he would bob like a cork
    }
  }
  function swim(h) {
    duck.vx += (pace(R.passed) - duck.vx) * Math.min(1, 4 * h);
    move(h);
    for (const o of R.junk) {
      if (o.bread && Math.abs(o.x - duck.x) < 74 && Math.abs(o.lane - duck.y) < 74) {
        addBread(1); AU.play('coin'); W.sparkles(o.x, o.lane, 6);
        o.bread = false;
      }
      if (o.passed) continue;
      if (Math.abs(o.x - duck.x) < 200) o.near = Math.min(o.near, gapTo(o));
      if (o.near <= 0) {
        if (!D.perks.save('snorkel', duck.x, duck.y)) return bonk();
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
      if (R.pt > 0.5 && !R.failPlayed) { R.failPlayed = true; AU.play('fail'); }
      if (R.pt > 1.9) gameOver();
    }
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
    if (p.name !== 'pipe') return W.spr('junk_' + p.name, o.x, y, 1, p.name === 'tyre' ? D.t * 0.4 + o.ph : p.sway ? Math.sin(D.t * 1.3 + o.ph) * 0.05 : 0);
    const top = y + p.hh;                                   // the pipe's end is drawn once, its shaft stretched down to the floor
    D.nine('junk_pipe', W.X(o.x - 60), W.Y(top + 2), 120 * s, (top + 2 - FLOOR) * s, s);
  }
  function world() {
    for (const o of R.junk) {
      o.parts.forEach((p) => drawPart(o, p));
      if (o.bread) W.spr('bread', o.x, o.lane + Math.sin(D.t * 3 + o.ph) * 8, 1, Math.sin(D.t * 2 + o.ph) * 0.2);
    }
    W.drawDuck(duck.x, duck.y, duck.pose, duck.rot, SAVE.wear);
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
    stats: { dodges: 'JUNK DODGED', close: 'CLOSE CALLS' },
    how: [['ic_hand', 'HOLD TO DIVE'], ['ic_swim', 'LET GO TO FLOAT UP'], ['junk_crate', 'DODGE THE JUNK', 0.45], ['ic_star', 'CLOSE CALLS SCORE 2'],
      ['bread', 'BREAD SHOWS THE WAY']],
    lesson: lesson,
    start: start, revive: revive, down: down, up: up, update: update, world: world, hud: hud,
    idle: drift,
    pause: up,
    test: { spawn: spawn, gapTo: gapTo },
  });
})();

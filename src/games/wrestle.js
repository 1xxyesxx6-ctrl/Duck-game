/* Duck Dunk Diving - lesson four: wrestling, in the old ring behind the dojo. Masked ducks come to wrestle, one after
   another. When he rears up (!), hold to dig in: his charge bounces off and leaves him dizzy. Let go then to shove
   him back, and push him out over the ropes. Dug in all the time, he leans you back; caught standing, his charge
   knocks you back. Pushed out yourself, and the run is over. The two only ever meet bill to bill. */
(function () {
  'use strict';
  const D = window.DDD, W = D.world, AU = D.audio, ctx = D.ctx, RG = D.A.meta.wrestle;
  const { R, SAVE, TAU, clamp, lerp, rand, pick, addBread, stat, say, learned, vibrate, gameOver } = D.kit;

  // ---------------------------------------------------------------- the ring (its measures come with its drawing)
  const X0 = RG.x0, MAT = W.DECK + RG.stand;                // they stand on the mat, as low as the coach's bucket
  const ROPE_L = X0 + (RG.posts[0] + RG.backposts[0]) / 2, ROPE_R = X0 + (RG.posts[1] + RG.backposts[1]) / 2;
  const GAP = 280, BUMP = 228;                              // apart when they square up, and when their bills meet
  const MID = (ROPE_L + ROPE_R) / 2, TRAVEL = (ROPE_R - ROPE_L - GAP) / 2;   // the fight moves this far either way: then a duck is on the ropes
  // the ducks who come to wrestle, in turn: colour, mask, name (the red mask is the one our duck can win)
  const RIVALS = [['white', 'mask_green', 'EL PATO'], ['blue', 'mask_purple', 'BIG BILL'], ['pink', 'mask_blue', 'PINK PANIC'],
    ['mallard', 'mask_black', 'THE MALLARD'], ['swamp', 'mask_purple', 'SWAMP KING'], ['ninja', 'mask_green', 'NIGHT DUCK'],
    ['gold', 'mask_black', 'GOLDEN BEAK']];
  // n: rivals pushed out so far. Later ones get ready quicker, stay dizzy less, feint, and are heavier to shove
  const hard = (n) => clamp(n / 9, 0, 1);
  const T = {
    idle: (n) => rand(lerp(0.9, 0.45, hard(n)), lerp(1.6, 1.0, hard(n))),   // s between his charges
    wind: (n) => lerp(0.62, 0.34, hard(n)),                // s he rears up before he charges: the '!'
    stun: (n) => lerp(1.0, 0.55, hard(n)) * (1 + D.perks.get('dizzy')),   // s he stays dizzy after his charge bounced off (a mask: longer)
    perfect: (n) => lerp(0.32, 0.2, hard(n)),              // a shove this soon after the bounce is a perfect one
    feint: (n) => (n < 2 ? 0 : lerp(0.15, 0.35, hard(n))), // he rears up and does not come
    push: (n) => lerp(0.44, 0.34, hard(n)),                // how far a shove sends him (of TRAVEL), half again if perfect
    hit: (n) => lerp(0.30, 0.38, hard(n)),                 // how far his charge sends you when you are not dug in
  };
  const LUNGE = 0.16, SHOVE = 0.22, NUDGE = 0.03, OFF = 0.35, LEAN = 0.1, BLOCK = 0.05, ENTER = 0.8;   // see down(), up() and his()

  // one text over the ring at a time: a new one takes the place of the last (BLOCK! then SHOVE!, SHOVE! then RING OUT!).
  // High over the ring, above the coach's bubbles (on a phone the bubbles reach higher, and the sky has room)
  function pop(text, x, size, color, life) {
    const i = W.pops.indexOf(R.popped);
    if (i >= 0) W.pops.splice(i, 1);
    W.pop(text, x, MAT + (D.tall ? 560 : 420), size, color, life);
    R.popped = W.pops[W.pops.length - 1];
  }

  // ---------------------------------------------------------------- the bout
  // state, ours: stand, brace (held), shove, reel (knocked back), cheer, out. off: s before we can dig in again
  // his: idle, wind, lunge, stun, back (after knocking us back), skid (shoved), out, enter, win
  const me = { state: 'stand', t: 0, dx: 0, off: 0, kind: '', landed: false, x: 0, y: 0, rot: 0 };
  const him = { state: 'idle', t: 0, dx: 0, next: 1, feint: false, look: {}, name: '', x: 0, y: 0, rot: 0, x0: 0, y0: 0 };
  let held = false;
  function start() {
    Object.assign(R, { phase: 'ready', pt: 0, line: 0, show: 0, beaten: 0, hits: 0, gain: 1, popped: null, me: me, him: him, failPlayed: false });
    Object.assign(me, { state: 'stand', t: 0, dx: 0, off: 0, rot: 0 });
    held = false;
    rival(false);
    place();
  }
  function rival(enter) {                                   // the next one: in over the ropes, or there already
    const [skin, face, name] = RIVALS[R.beaten % RIVALS.length], lap = Math.floor(R.beaten / RIVALS.length);
    Object.assign(him, { look: { skin: skin, face: face }, name: name + (lap ? ' ' + 'I'.repeat(lap + 1) : ''), t: 0, dx: 0, rot: 0,
      state: enter ? 'enter' : 'idle', next: T.idle(R.beaten), feint: false, x0: ROPE_R + 260, y0: W.DECK });
    R.hits = 0;
  }
  function revive() {                                       // back in the ring, in the middle again
    Object.assign(R, { phase: 'ready', pt: 0, line: 0, show: 0, hits: 0 });
    Object.assign(me, { state: 'stand', t: 0, dx: 0, off: 0, rot: 0 });
    Object.assign(him, { state: 'idle', t: 0, dx: 0, rot: 0, next: 1.2 });
    held = false;
    place();
    W.poof(me.x, me.y, 8);
  }

  // hold: dig in. Let go: shove. While he is dizzy that sends him flying back; while he stands it is a nudge that
  // leaves us off balance for a moment; while he rears up or charges it bounces off him.
  function down() {
    held = true;
    if (R.phase === 'ready') { R.phase = 'fight'; R.pt = 0; him.t = 0; him.next = 1; AU.play('coin'); pop('FIGHT!', MID, 90, '#ffd640', 1); }
    if (R.phase === 'fight' && me.state === 'stand' && me.off <= 0) brace();
  }
  function up() {
    held = false;
    if (R.phase === 'fight' && me.state === 'brace') shove();
  }
  function brace() { Object.assign(me, { state: 'brace', t: 0 }); AU.play('flap'); }
  function shove() {
    const s = him.state;
    const kind = s === 'stun' ? (him.t < T.perfect(R.beaten) ? 'perfect' : 'big') : s === 'wind' || s === 'lunge' ? 'bounce' : 'nudge';
    Object.assign(me, { state: 'shove', t: 0, kind: kind, landed: false });
    AU.play('flap');
  }
  function land() {                                         // the shove arrives, at the top of the lunge
    const n = R.beaten, k = me.kind, at = (me.x + him.x) / 2;
    me.landed = true;
    if (k === 'big' || k === 'perfect') {
      const top = k === 'perfect';
      R.line += T.push(n) * (top ? 1.5 : 1);
      R.gain = top ? 2 : 1;
      R.score += R.gain;
      stat('shoves', 1);
      Object.assign(him, { state: 'skid', t: 0, dx: 0 });
      AU.play(top ? 'crack' : 'thud'); vibrate(top ? [20, 30, 20] : 20);
      W.sparkles(at, MAT + 110, top ? 10 : 6);
      W.poof(him.x + 40, MAT + 10, 4);
      pop(top ? 'PERFECT! +2' : 'SHOVE! +1', at, top ? 76 : 60, top ? '#ffd640' : '#9cf27a', 0.9);
    } else if (k === 'nudge') {
      R.line = Math.min(0.95, R.line + NUDGE); me.off = OFF; AU.play('thud');   // only a real shove puts him out
    } else {                                                // he was set: it bounces off him
      R.line -= 0.1; me.off = OFF + 0.1; AU.play('bonk');
      pop('HE WAS READY!', at, 52, '#9fd8ff', 0.8);
    }
  }
  function bump() {                                         // his charge arrives
    const n = R.beaten, at = (me.x + him.x) / 2;
    if (me.state === 'brace') {
      R.line = Math.min(0.95, R.line + BLOCK);
      stat('blocks', 1);
      Object.assign(him, { state: 'stun', t: 0 });
      AU.play('thud'); vibrate(15);
      W.sparkles(at, MAT + 110, 5);
      pop('BLOCK!', at, 56, '#ffffff', 0.7);
      return;
    }
    R.line -= T.hit(n); R.hits++;
    Object.assign(him, { state: 'back', t: 0 });
    Object.assign(me, { state: 'reel', t: 0, dx: 0 });
    AU.play('bonk'); vibrate(70);
    W.sparkles(at, MAT + 110, 8);
    pop('OOF!', me.x, 64, '#9fd8ff', 0.8);
    if (R.line <= -1) ko();
    else if (Math.random() < 0.5) say(pick(['DIG IN, KID!', 'HOLD WHEN|HE REARS UP!', 'WATCH HIS WINGS!']), 'old_sigh', 1.4);
  }
  function ringOut() {                                      // over the ropes he goes
    const clean = !R.hits;
    R.beaten++;
    R.score += 1;
    stat('ringouts', 1);
    if (clean) stat('flawless', 1);
    addBread(clean ? 2 : 1); AU.play('coin');
    Object.assign(him, { state: 'out', t: 0, x0: him.x, y0: him.y });
    Object.assign(me, { state: 'cheer', t: 0, dx: 0 });
    AU.play('whoosh'); vibrate([30, 40, 30]);
    W.poof(ROPE_R, MAT + 120, 8);
    pop((clean ? 'FLAWLESS! +' : 'RING OUT! +') + (R.gain + 1), MID, 80, clean ? '#ffd640' : '#9cf27a', 1.3);   // the last shove's points too
    if (!SAVE.told.wrestle) { learned(); say('THAT\'S WRESTLING, KID!', 'old_cheer', 2.2, 0.6); }
    else if (R.beaten % 3 === 0) say(pick(['OUT OF MY RING!', 'NEXT!', 'THAT\'S MY STUDENT!']), 'old_cheer', 1.6, 0.6);
  }
  function ko() {                                           // over the ropes we go
    Object.assign(R, { phase: 'ko', pt: 0, failPlayed: false });
    Object.assign(me, { state: 'out', t: 0, x0: me.x, y0: me.y });
    Object.assign(him, { state: 'win', t: 0 });
    held = false;
    AU.play('whoosh'); vibrate(90);
    pop('RING OUT!', MID, 90, '#9fd8ff', 1.2);
    say(pick(['UP YOU GET, KID.', 'DIG IN WHEN|HE REARS UP!', 'AGAIN. AND AGAIN.']), 'old_sigh', 1.6, 0.8);
  }

  // ---------------------------------------------------------------- the clock
  function ours(dt) {
    me.t += dt;
    if (me.state === 'stand' && held && me.off <= 0 && R.phase === 'fight') brace();
    if (me.state === 'brace' && (him.state === 'idle' || him.state === 'wind')) R.line -= LEAN * dt;   // he leans on us
    if (me.state === 'shove') {
      me.dx = (GAP - BUMP) * Math.sin(Math.PI * Math.min(1, me.t / SHOVE));
      if (!me.landed && me.t >= SHOVE * 0.4) land();
      if (me.t >= SHOVE) Object.assign(me, { state: 'stand', t: 0, dx: 0 });
    } else if (me.state === 'reel') {
      if (me.t >= 0.45) Object.assign(me, { state: 'stand', t: 0 });
    } else if (me.state === 'cheer') {
      if (him.state !== 'out' && him.state !== 'enter') Object.assign(me, { state: 'stand', t: 0 });
    }
  }
  function his(dt) {
    const n = R.beaten, s = him.state;
    him.t += dt;
    if (s === 'idle') {
      him.dx += (0 - him.dx) * Math.min(1, dt * 10);
      if (R.phase === 'fight' && him.t >= him.next) { Object.assign(him, { state: 'wind', t: 0, feint: Math.random() < T.feint(n) }); AU.play('quack'); }
    } else if (s === 'wind') {
      him.dx = -20 * Math.min(1, him.t / 0.15);           // he rears back
      if (him.t >= T.wind(n)) Object.assign(him, him.feint ? { state: 'idle', t: 0, next: T.idle(n) * 0.6 } : { state: 'lunge', t: 0 });
    } else if (s === 'lunge') {
      him.dx = lerp(-20, GAP - BUMP, Math.min(1, him.t / LUNGE));
      if (him.t >= LUNGE) bump();
    } else if (s === 'stun' || s === 'back') {
      him.dx += (0 - him.dx) * Math.min(1, dt * 8);
      if (him.t >= (s === 'stun' ? T.stun(n) : 0.4)) Object.assign(him, { state: 'idle', t: 0, next: T.idle(n) });
    } else if (s === 'skid') {
      if (him.t >= 0.32) {
        if (R.line >= 1) ringOut();
        else Object.assign(him, { state: 'idle', t: 0, next: T.idle(n) * 0.8 });
      }
    } else if (s === 'out') {
      if (him.t >= 1.1) { rival(true); R.line = 0; AU.play('flap'); }
    } else if (s === 'enter') {
      if (him.t >= ENTER) { Object.assign(him, { state: 'idle', t: 0, next: T.idle(n) + 0.3 }); pop(him.name, him.x, 54, '#ffd640', 1.4); AU.play('thud'); }
    }
  }
  function update(dt) {
    R.pt += dt;
    me.off = Math.max(0, me.off - dt);
    if (R.phase !== 'ko') {
      ours(dt); his(dt);
      if (R.phase === 'fight' && R.line <= -1) ko();       // leaned on or bounced back over the ropes
    }
    else {
      me.t += dt; him.t += dt;
      if (R.pt > 0.6 && !R.failPlayed) { R.failPlayed = true; AU.play('fail'); }
      if (R.pt > 1.9) gameOver();
    }
    R.show += (R.line - R.show) * Math.min(1, dt * (him.state === 'enter' ? 3 : 10));   // back to the middle while he climbs in
    place();
  }
  function idle(dt) { R.pt += dt; me.t += dt; him.t += dt; place(); }   // under the game-over panel: the flights go on

  // where the two are, and how they stand
  function myPose() {
    const s = me.state;
    if (s === 'brace') return 'crouch';
    if (s === 'shove') return 'dive';
    if (s === 'reel' || s === 'out') return 'panic';
    if (s === 'cheer') return 'happy';
    return D.t % 3.1 < 0.12 ? 'blink' : 'stand';
  }
  function hisPose() {
    const s = him.state;
    if (s === 'wind') return 'flap_up';
    if (s === 'lunge') return 'dive';
    if (s === 'stun') return 'wet';
    if (s === 'skid' || s === 'out') return 'panic';
    if (s === 'enter') return Math.floor(D.t * 10) % 2 ? 'flap_mid' : 'flap_down';
    if (s === 'win') return 'happy';
    return (D.t + 1.3) % 3.4 < 0.12 ? 'blink' : 'stand';
  }
  function place() {
    const c = MID + clamp(R.show, -1, 1) * TRAVEL, mp = myPose(), hp = hisPose();
    me.pose = mp; him.pose = hp;
    if (me.state === 'out') {                               // up over the ropes, over the coach's head and away
      const u = me.t / 1.2;
      Object.assign(me, { x: me.x0 - 560 * u, y: me.y0 + 820 * u - 380 * u * u, rot: -me.t * 9 });
    } else {
      const hop = me.state === 'cheer' ? Math.abs(Math.sin(me.t * 9)) * 26 : me.state === 'reel' ? Math.sin(Math.min(1, me.t / 0.45) * Math.PI) * 20 : 0;
      Object.assign(me, { x: c - GAP / 2 + me.dx, y: MAT + W.footOf(mp) + hop, rot: me.state === 'reel' ? 0.25 : me.off > 0 ? Math.sin(me.t * 30) * 0.06 : 0 });
    }
    if (him.state === 'out') {                              // flung over the far ropes, off into the town
      const u = him.t / 1.1;
      Object.assign(him, { x: him.x0 + 300 * u, y: him.y0 + 760 * u - 420 * u * u, rot: him.t * 10 });
    } else if (him.state === 'enter') {                     // a leap in over the ropes
      const u = Math.min(1, him.t / ENTER), tx = c + GAP / 2;
      Object.assign(him, { x: lerp(him.x0, tx, u), y: lerp(him.y0, MAT, u) + W.footOf(hp) + Math.sin(u * Math.PI) * 300, rot: 0 });
    } else {
      const hop = him.state === 'win' ? Math.abs(Math.sin(him.t * 8)) * 30 : him.state === 'wind' ? Math.min(1, him.t / 0.15) * 14 : 0;
      Object.assign(him, { x: c + GAP / 2 - him.dx, y: MAT + W.footOf(hp) + hop, rot: him.state === 'skid' ? -0.2 : 0 });
    }
  }

  // the first bout: the coach talks him through it
  function lesson() {
    if (R.phase === 'ready') return 'LESSON FOUR: WRESTLING.|PUSH HIM OUT, KID!';
    if (R.phase !== 'fight') return null;
    const s = him.state;
    if (s === 'stun') return 'NOW LET GO!|SHOVE HIM!';
    if (s === 'wind' || s === 'lunge') return 'HE\'S COMING!|HOLD ON TIGHT!';
    if (s === 'skid' || s === 'out') return 'THAT\'S IT!';
    return 'WHEN HE REARS UP,|HOLD TO DIG IN!';
  }

  // ---------------------------------------------------------------- drawing
  // the yard behind the dojo: the old brick wall, concrete where the pool would be (drawn like the dojo's deck), the
  // earth under it with the old sewer pipe (the bottom of the pool drawing), the dojo and its tower
  function scene() {
    const s = W.cam.s, M = D.A.meta, cm = M.cliff, sea = M.sea, x = Math.round(W.X(12) * D.S) / D.S;   // on a whole pixel: no seam
    W.tile('wall', M.wall.h * M.wall.scale, 0);
    const top = 298, h = (sea.h - top) * sea.scale, ww = sea.w * sea.scale, y = W.Y(3);     // its rows under the pool's floor
    for (let wx = Math.floor(W.vl / ww) * ww; wx < W.vr; wx += ww) ctx.drawImage(D.IM.sea, 0, top, sea.w, sea.h - top, W.X(wx), y, ww * s + 1, h * s);
    ctx.fillStyle = 'rgb(' + sea.bottom + ')'; ctx.fillRect(0, y + h * s - 1, D.W, D.H);
    ctx.fillStyle = '#1a1420'; ctx.fillRect(x, W.Y(44.5), D.W - x, 42 * s);              // as thick as the dojo's: ink, top, ink
    ctx.fillStyle = 'rgb(196,188,198)'; ctx.fillRect(x, W.Y(36.5), D.W - x, 26 * s);
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, x, D.H); ctx.clip();                                   // not the pool's ladder
    ctx.drawImage(D.IM.cliff, W.X(cm.x0), W.Y(cm.y0), cm.w * s, cm.h * s);
    ctx.restore();
    if (D.tall) W.spr('sign', -150, W.GROUND - 2, 0.72); else W.spr('sign', -229, W.GROUND - 2, 1);
    W.spr('wr_back', X0, W.DECK);
  }
  function rivalDuck() {
    const o = him;
    ctx.save();
    ctx.translate(W.X(o.x), W.Y(o.y)); ctx.rotate(o.rot); ctx.scale(-1, 1);                 // he faces our duck
    W.drawDuckUI(0, 0, o.pose, W.cam.s, o.look);
    ctx.restore();
  }
  function headOf(o) {                                      // the middle of his head, in the world (he faces left)
    const h = D.A.meta.duck.head[o.pose];
    return { x: o.x - h[0], y: o.y - h[1] };
  }
  function world() {
    const flying = (o) => o.state === 'out' || o.state === 'enter';
    if (!flying(him)) rivalDuck();
    if (me.state !== 'out') W.drawDuck(me.x, me.y, me.pose, me.rot, SAVE.wear);
    W.spr('wr_front', X0, W.DECK);
    if (flying(him)) rivalDuck();
    if (me.state === 'out') W.drawDuck(me.x, me.y, me.pose, me.rot, SAVE.wear);
    const h = headOf(him), s = W.cam.s;
    if (him.state === 'wind') {                             // he rears up: hold now
      const k = Math.min(1, him.t / 0.12);
      D.text('!', W.X(h.x), W.Y(h.y + 110) + Math.sin(D.t * 40) * 3, 120 * s * (0.4 + 0.6 * W.easeOutBack(k)), '#ffd640');
    }
    if (him.state === 'stun') {                             // dizzy: let go now
      for (let i = 0; i < 3; i++) {
        const a = D.t * 5 + (i * TAU) / 3;
        W.spr('sparkle', h.x + Math.cos(a) * 46, h.y + 62 + Math.sin(a) * 14, 0.9, a);
      }
    }
  }
  function hud() {
    if (R.phase !== 'ready') return;
    const press = (Math.sin(D.t * 6) + 1) / 2;
    D.spr('ic_hand', W.X(me.x + 10), W.Y(me.y - 110) + press * 14, 1.1 - press * 0.12);
  }

  D.addGame({
    id: 'wrestle', name: 'WRESTLE', icon: 'wrestle', over: 'RING OUT!',
    need: { stat: 'bike_best', n: 2, text: 'SCORE 2|IN BIKE' },
    view: { l: -250, r: 800, t: 640, b: -100 },
    stats: { ringouts: 'RING-OUTS', blocks: 'BLOCKS', flawless: 'FLAWLESS ROUNDS' },
    how: [['ic_wrestle', 'PUSH HIM OUT OF THE RING'], ['ic_hand', 'HOLD WHEN HE REARS UP'], ['ic_play', 'LET GO WHILE HE\'S DIZZY'],
      ['ic_star', 'QUICK SHOVES SCORE 2'], ['ic_retry', 'DON\'T HOLD ALL THE TIME']],
    lesson: lesson, scene: scene,
    start: start, revive: revive, down: down, up: up, update: update, world: world, hud: hud, idle: idle,
    pause() { held = false; if (me.state === 'brace') Object.assign(me, { state: 'stand', t: 0 }); },
    test: { T: T, RIVALS: RIVALS, me: me, him: him, MID: MID, TRAVEL: TRAVEL, GAP: GAP },
  });
})();

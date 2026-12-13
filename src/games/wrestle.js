/* Duck Dunk Diving - lesson four: wrestling, in the old ring behind the dojo. Masked ducks come to wrestle, one after
   another, each in his own way. When he rears up (!), hold to dig in: his charge bounces off and leaves him dizzy. Let
   go then to shove him back, and push him out over the ropes. When he crouches to grab (a crossed-out hand over him),
   let go: dug in, he gets hold of you and throws you; standing, he grabs at nothing and stumbles, open to a shove.
   Dug in all the time, he leans you back; caught standing, his charge knocks you back. Pushed out yourself, and the
   run is over. The two only ever meet bill to bill. */
(function () {
  'use strict';
  const D = window.DDD, W = D.world, AU = D.audio, ctx = D.ctx, RG = D.A.meta.wrestle;
  const { R, SAVE, TAU, clamp, lerp, rand, pick, addBread, stat, say, learned, vibrate, gameOver, tier } = D.kit;

  // ---------------------------------------------------------------- the ring (its measures come with its drawing)
  const X0 = RG.x0, MAT = W.DECK + RG.stand;                // they stand on the mat, as low as the coach's bucket
  const ROPE_L = X0 + (RG.posts[0] + RG.backposts[0]) / 2, ROPE_R = X0 + (RG.posts[1] + RG.backposts[1]) / 2;
  const GAP = 280, BUMP = 228;                              // apart when they square up, and when their bills meet
  const MID = (ROPE_L + ROPE_R) / 2, TRAVEL = (ROPE_R - ROPE_L - GAP) / 2;   // the fight moves this far either way: then a duck is on the ropes

  // how a rival wrestles: the moves he picks from, at random (a move twice in the list comes twice as often), how slow
  // he is (his times are this much longer), how heavy (a shove moves him this much less) and how big he is drawn.
  //   charge: rears up (!) and charges.  double: rears up (!!) and charges twice: hold on for both.
  //   slam: rears up long (a red !) and charges hard: dug in, he is dizzy longer, but it still pushes you back a little.
  //   grab: crouches (the crossed-out hand) and grabs: let go.  trick: rears up as if to charge, then grabs instead.
  const STYLES = {
    plain: { tag: '', moves: ['charge'] },
    heavy: { tag: 'HEAVY', moves: ['slam', 'charge', 'slam'], slow: 1.15, weight: 1.3, size: 1.14 },
    fast: { tag: 'FAST', moves: ['double', 'charge', 'double'], slow: 0.85 },
    grabber: { tag: 'GRABBER', moves: ['grab', 'charge', 'grab'] },
    bully: { tag: 'HEAVY GRABBER', moves: ['slam', 'grab', 'charge', 'grab'], slow: 1.1, weight: 1.2, size: 1.1 },
    sneaky: { tag: 'SNEAKY', moves: ['charge', 'trick', 'double', 'grab', 'trick'], feints: 1.6 },
    champ: { tag: 'CHAMPION', moves: ['charge', 'double', 'slam', 'grab', 'trick'], slow: 0.9, weight: 1.15, size: 1.06 },
  };
  // the ducks who come to wrestle, in turn: colour, mask, name, style (the red mask is the one our duck can win)
  const RIVALS = [['white', 'mask_green', 'EL PATO', 'plain'], ['blue', 'mask_purple', 'BIG BILL', 'heavy'],
    ['pink', 'mask_blue', 'PINK PANIC', 'fast'], ['mallard', 'mask_black', 'THE MALLARD', 'grabber'],
    ['swamp', 'mask_purple', 'SWAMP KING', 'bully'], ['ninja', 'mask_green', 'NIGHT DUCK', 'sneaky'],
    ['gold', 'mask_black', 'GOLDEN BEAK', 'champ']];
  // n: rivals pushed out so far. Later ones get ready quicker, stay dizzy less, feint, and are heavier to shove. A harder
  // tier counts HEAD more: on LEGEND the first one is as quick as the sixth on NORMAL (the tenth is as quick as they get)
  const HEAD = [0, 1, 2, 4, 5];
  const climb = (n) => n + HEAD[tier()];
  const hard = (n) => clamp(climb(n) / 9, 0, 1);
  const my = (k, d) => (him.style && him.style[k]) || d;   // the rival's own measure, or d
  const T = {
    idle: (n) => rand(lerp(0.85, 0.42, hard(n)), lerp(1.5, 0.95, hard(n))) * my('slow', 1),   // s between his moves
    wind: (n) => lerp(0.58, 0.32, hard(n)) * my('slow', 1),   // s he rears up before he charges: the '!'
    gwind: (n) => lerp(0.66, 0.4, hard(n)) * my('slow', 1),   // s he crouches before he grabs
    stun: (n) => lerp(0.95, 0.52, hard(n)) * (1 + D.perks.get('dizzy')),   // s he stays dizzy after his charge bounced off (a mask: longer)
    perfect: (n) => lerp(0.32, 0.2, hard(n)),              // a shove this soon after he is dizzy is a perfect one
    feint: (n) => (climb(n) < 2 ? 0 : lerp(0.12, 0.3, hard(n)) * my('feints', 1)),   // he rears up and does not come
    push: (n) => lerp(0.42, 0.32, hard(n)) / my('weight', 1),   // how far a shove sends him (of TRAVEL), half again if perfect
    hit: (n) => lerp(0.30, 0.38, hard(n)),                 // how far his charge sends you when you are not dug in
  };
  const LUNGE = 0.16, SHOVE = 0.22, NUDGE = 0.03, OFF = 0.35, LEAN = 0.15, BLOCK = 0.05, ENTER = 0.8;   // see down(), up() and his()
  const SLAM = { wind: 1.7, lunge: 1.6, hit: 1.7, stun: 1.25, back: 0.06 };  // a slam to a charge: its times, its hit, how long he stays dizzy, and how far it pushes you dug in
  const RECOIL = 0.2, GLUNGE = 0.2, THROW = 1.4, THROWN = 0.7, TRICK = 0.55;   // between a double's two charges; a grab; a throw's hit (to a charge's) and flight; when a trick turns into a grab (of the wind)
  const TIPS = { double: 'TWO CHARGES!|HOLD ON FOR BOTH!', slam: 'A BIG ONE! DIG IN!|IT STILL PUSHES YOU.', grab: 'HE GRABS? LET GO!|DON\'T DIG IN!',
    trick: 'WATCH HIM! HE CAN|STILL GO FOR A GRAB.' };

  // one text over the ring at a time: a new one takes the place of the last (BLOCK! then SHOVE!, SHOVE! then RING OUT!).
  // High over the ring, above the coach's bubbles (on a phone the bubbles reach higher, and the sky has room)
  function pop(text, x, size, color, life) {
    const i = W.pops.indexOf(R.popped);
    if (i >= 0) W.pops.splice(i, 1);
    W.pop(text, x, MAT + (D.tall ? 560 : 420), size, color, life);
    R.popped = W.pops[W.pops.length - 1];
  }

  // ---------------------------------------------------------------- the bout
  // state, ours: stand, brace (held), shove, reel (knocked back), thrown, cheer, out. off: s before we can dig in again
  // his: idle, wind (before a charge), gwind (before a grab), lunge, recoil (between a double's charges), glunge (the
  // grab), stun (dizzy; whiff: after grabbing at nothing), back (after knocking us back), skid (shoved), out, enter, win
  const me = { state: 'stand', t: 0, dx: 0, off: 0, kind: '', landed: false, x: 0, y: 0, rot: 0 };
  const him = { state: 'idle', t: 0, dx: 0, next: 1, move: 'charge', second: false, whiff: false, style: null, size: 1, look: {}, name: '',
    x: 0, y: 0, rot: 0, x0: 0, y0: 0 };
  let held = false;
  function start() {
    Object.assign(R, { phase: 'ready', pt: 0, line: 0, show: 0, beaten: 0, hits: 0, gain: 1, popped: null, me: me, him: him, failPlayed: false, told: {} });
    Object.assign(me, { state: 'stand', t: 0, dx: 0, off: 0, rot: 0 });
    held = false;
    rival(false);
    place();
  }
  function rival(enter) {                                   // the next one: in over the ropes, or there already
    const [skin, face, name, style] = RIVALS[R.beaten % RIVALS.length], lap = Math.floor(R.beaten / RIVALS.length), st = STYLES[style];
    Object.assign(him, { look: { skin: skin, face: face }, name: name + (lap ? ' ' + 'I'.repeat(lap + 1) : ''), style: st, kind: style, size: st.size || 1,
      t: 0, dx: 0, rot: 0, state: enter ? 'enter' : 'idle', next: 0, move: 'charge', second: false, whiff: false, x0: ROPE_R + 260, y0: W.DECK });
    him.next = T.idle(R.beaten);
    R.hits = 0;
  }
  function revive() {                                       // back in the ring, in the middle again
    Object.assign(R, { phase: 'ready', pt: 0, line: 0, show: 0, hits: 0 });
    Object.assign(me, { state: 'stand', t: 0, dx: 0, off: 0, rot: 0 });
    Object.assign(him, { state: 'idle', t: 0, dx: 0, rot: 0, next: 1.2, second: false, whiff: false });
    held = false;
    place();
    W.poof(me.x, me.y, 8);
  }

  // hold: dig in. Let go: shove. While he is dizzy that sends him flying back; while he stands it is a nudge that
  // leaves us off balance for a moment; while he rears up or charges it bounces off him. Letting go while he goes for
  // a grab is no shove: it is what to do
  function down() {
    held = true;
    if (R.phase === 'ready') { R.phase = 'fight'; R.pt = 0; him.t = 0; him.next = 1; AU.play('coin'); pop('FIGHT!', MID, 90, '#ffd640', 1); }
    if (R.phase === 'fight' && me.state === 'stand' && me.off <= 0) brace();
  }
  function up() {
    held = false;
    if (R.phase !== 'fight' || me.state !== 'brace') return;
    if (him.state === 'gwind' || him.state === 'glunge') Object.assign(me, { state: 'stand', t: 0 });
    else shove();
  }
  function brace() { Object.assign(me, { state: 'brace', t: 0 }); AU.play('flap'); }
  function shove() {
    const s = him.state;
    const kind = s === 'stun' ? (him.t < T.perfect(R.beaten) ? 'perfect' : 'big') : s === 'wind' || s === 'lunge' || s === 'recoil' ? 'bounce' : 'nudge';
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
      R.line -= 0.1; me.off = OFF + 0.1; AU.play('bonk'); R.cause = 'bounce';
      pop('HE WAS READY!', at, 52, '#9fd8ff', 0.8);
    }
  }
  function bump() {                                         // his charge arrives
    const n = R.beaten, at = (me.x + him.x) / 2, slam = him.move === 'slam';
    if (me.state === 'brace') {
      R.line = slam ? R.line - SLAM.back : Math.min(0.95, R.line + BLOCK);
      if (slam) R.cause = 'slam';
      stat('blocks', 1);
      AU.play('thud'); vibrate(slam ? 40 : 15);
      W.sparkles(at, MAT + 110, slam ? 9 : 5);
      if (him.move === 'double' && !him.second) {           // and here comes the second one
        Object.assign(him, { state: 'recoil', t: 0, second: true });
        return pop('BLOCK! AGAIN!', at, 56, '#ffffff', 0.6);
      }
      Object.assign(him, { state: 'stun', t: 0, whiff: false });
      pop(slam ? 'BIG BLOCK!' : 'BLOCK!', at, slam ? 64 : 56, '#ffffff', 0.7);
      if (R.line <= -1) ko();
      return;
    }
    hurt(T.hit(n) * (slam ? SLAM.hit : 1), 'reel', slam ? 'SLAMMED!' : 'OOF!', at);
  }
  function grab() {                                         // his grab arrives
    const at = (me.x + him.x) / 2;
    if (me.state === 'brace') return hurt(T.hit(R.beaten) * THROW, 'thrown', 'THROWN!', at);   // dug in: he has hold of us, and over we go
    Object.assign(him, { state: 'stun', t: 0, whiff: true });   // he grabs at nothing and stumbles: shove him now
    me.dx = -36;                                            // we sway out of reach
    stat('slips', 1);
    AU.play('whoosh'); vibrate(15);
    pop('MISSED YOU!', at, 56, '#ffffff', 0.7);
  }
  function hurt(by, how, text, at) {                        // knocked back by a charge (reel) or a throw (thrown)
    R.line -= by; R.hits++; R.cause = him.move;
    Object.assign(him, { state: 'back', t: 0 });
    Object.assign(me, { state: how, t: 0, dx: 0 });
    AU.play('bonk'); if (how === 'thrown') AU.play('whoosh');
    vibrate(how === 'thrown' ? 90 : 70);
    W.sparkles(at, MAT + 110, 8);
    pop(text, me.x, 64, '#9fd8ff', 0.8);
    if (R.line <= -1) ko();
    else if (Math.random() < 0.5) say(how === 'thrown' ? pick(['DON\'T DIG IN|WHEN HE GRABS!', 'LET GO, KID!|HE CAN\'T GRAB AIR.']) :
      pick(['DIG IN, KID!', 'HOLD WHEN|HE REARS UP!', 'WATCH HIS WINGS!']), 'old_sigh', 1.4);
  }
  function ringOut() {                                      // over the ropes he goes
    const clean = !R.hits, boss = !!him.style.tag;
    R.beaten++;
    R.score += 1;
    stat('ringouts', 1);
    if (clean) stat('flawless', 1);
    addBread((clean ? 2 : 1) + (boss ? 1 : 0)); AU.play('coin');
    Object.assign(him, { state: 'out', t: 0, x0: him.x, y0: him.y });
    Object.assign(me, { state: 'cheer', t: 0, dx: 0 });
    AU.play('whoosh'); vibrate([30, 40, 30]);
    W.poof(ROPE_R, MAT + 120, 8);
    pop((clean ? 'FLAWLESS! +' : 'RING OUT! +') + (R.gain + 1), MID, 80, clean ? '#ffd640' : '#9cf27a', 1.3);   // the last shove's points too
    if (!SAVE.told.wrestle) { learned(); say('THAT\'S WRESTLING, KID!', 'old_cheer', 2.2, 0.6); }
    else if (R.beaten % 3 === 0) say(pick(['OUT OF MY RING!', 'NEXT!', 'THAT\'S MY STUDENT!']), 'old_cheer', 1.6, 0.6);
  }
  function ko() {                                           // over the ropes we go
    Object.assign(R, { phase: 'ko', pt: 0, failPlayed: false, end: R.cause || 'lean', foe: him.kind });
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
    if (me.state === 'brace' && (him.state === 'idle' || him.state === 'wind' || him.state === 'gwind')) { R.line -= LEAN * dt; R.cause = 'lean'; }   // he leans on us
    if (me.state === 'stand') me.dx += (0 - me.dx) * Math.min(1, dt * 6);
    if (me.state === 'shove') {
      me.dx = (GAP - BUMP) * Math.sin(Math.PI * Math.min(1, me.t / SHOVE));
      if (!me.landed && me.t >= SHOVE * 0.4) land();
      if (me.t >= SHOVE) Object.assign(me, { state: 'stand', t: 0, dx: 0 });
    } else if (me.state === 'reel') {
      if (me.t >= 0.45) Object.assign(me, { state: 'stand', t: 0 });
    } else if (me.state === 'thrown') {
      if (me.t >= THROWN) { Object.assign(me, { state: 'stand', t: 0 }); W.poof(me.x, MAT + 10, 5); AU.play('thud'); }
    } else if (me.state === 'cheer') {
      if (him.state !== 'out' && him.state !== 'enter') Object.assign(me, { state: 'stand', t: 0 });
    }
  }
  function choose(n) {                                      // his next move, and when he rears up for it
    const m = pick(him.style.moves);
    Object.assign(him, { move: m, second: false, t: 0, state: m === 'grab' ? 'gwind' : 'wind', feint: m === 'charge' && Math.random() < T.feint(n) });
    AU.play('quack');
    if (TIPS[m] && !R.told[m]) { R.told[m] = true; say(TIPS[m], 'old_talk', 2); }
  }
  function his(dt) {
    const n = R.beaten, s = him.state, slam = him.move === 'slam';
    him.t += dt;
    if (s === 'idle') {
      him.dx += (0 - him.dx) * Math.min(1, dt * 10);
      if (R.phase === 'fight' && him.t >= him.next) choose(n);
    } else if (s === 'wind') {
      him.dx = -20 * Math.min(1, him.t / 0.15) + (slam ? Math.sin(him.t * 50) * 4 : 0);   // he rears back (a slam: shaking)
      const wind = T.wind(n) * (slam ? SLAM.wind : 1);
      if (him.move === 'trick' && him.t >= wind * TRICK) Object.assign(him, { state: 'gwind', t: 0 });   // not a charge after all
      else if (him.t >= wind) Object.assign(him, him.feint ? { state: 'idle', t: 0, next: T.idle(n) * 0.6 } : { state: 'lunge', t: 0 });
    } else if (s === 'gwind') {
      him.dx = -8 + Math.sin(him.t * 30) * 3;                // low, swaying, wings ready
      if (him.t >= T.gwind(n)) Object.assign(him, { state: 'glunge', t: 0 });
    } else if (s === 'lunge') {
      const k = LUNGE * (slam ? SLAM.lunge : 1);
      him.dx = lerp(him.second ? -14 : -20, GAP - BUMP, Math.min(1, him.t / k));
      if (him.t >= k) bump();
    } else if (s === 'recoil') {
      him.dx = lerp(GAP - BUMP, -14, Math.min(1, him.t / RECOIL));
      if (him.t >= RECOIL) Object.assign(him, { state: 'lunge', t: 0 });
    } else if (s === 'glunge') {
      him.dx = lerp(-8, GAP - BUMP + 26, Math.min(1, him.t / GLUNGE));   // he reaches further than a charge
      if (him.t >= GLUNGE) grab();
    } else if (s === 'stun' || s === 'back') {
      him.dx += (0 - him.dx) * Math.min(1, dt * (him.whiff ? 4 : 8));
      const long = s === 'back' ? 0.4 : T.stun(n) * (slam ? SLAM.stun : 1) * (him.whiff ? 0.85 : 1);
      if (him.t >= long) Object.assign(him, { state: 'idle', t: 0, next: T.idle(n), whiff: false });
    } else if (s === 'skid') {
      if (him.t >= 0.32) {
        if (R.line >= 1) ringOut();
        else Object.assign(him, { state: 'idle', t: 0, next: T.idle(n) * 0.8 });
      }
    } else if (s === 'out') {
      if (him.t >= 1.1) { rival(true); R.line = 0; AU.play('flap'); }
    } else if (s === 'enter') {
      if (him.t >= ENTER) {
        Object.assign(him, { state: 'idle', t: 0, next: T.idle(n) + 0.3 });
        pop(him.name, him.x, 54, '#ffd640', 1.4); AU.play('thud');
        if (him.style.tag) W.pop(him.style.tag, MID, MAT + (D.tall ? 470 : 340), 40, '#ffffff', 1.4);
      }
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
    if (s === 'reel' || s === 'out' || s === 'thrown') return 'panic';
    if (s === 'cheer') return 'happy';
    return D.t % 3.1 < 0.12 ? 'blink' : 'stand';
  }
  function hisPose() {
    const s = him.state;
    if (s === 'wind' || s === 'recoil') return 'flap_up';
    if (s === 'gwind') return 'crouch';
    if (s === 'glunge') return 'flap_mid';
    if (s === 'lunge') return 'dive';
    if (s === 'stun') return him.whiff && him.t < 0.3 ? 'panic' : 'wet';
    if (s === 'skid' || s === 'out') return 'panic';
    if (s === 'enter') return Math.floor(D.t * 10) % 2 ? 'flap_mid' : 'flap_down';
    if (s === 'win') return 'happy';
    return (D.t + 1.3) % 3.4 < 0.12 ? 'blink' : 'stand';
  }
  function place() {
    const c = MID + clamp(R.show, -1, 1) * TRAVEL, mp = myPose(), hp = hisPose(), k = him.size;
    me.pose = mp; him.pose = hp;
    if (me.state === 'out') {                               // up over the ropes, over the coach's head and away
      const u = me.t / 1.2;
      Object.assign(me, { x: me.x0 - 560 * u, y: me.y0 + 820 * u - 380 * u * u, rot: -me.t * 9 });
    } else if (me.state === 'thrown') {                     // over his shoulder in a flip, down on our feet again further back
      const u = Math.min(1, me.t / THROWN);
      Object.assign(me, { x: c - GAP / 2 + 40 * (1 - u), y: MAT + W.footOf(mp) + Math.sin(u * Math.PI) * 240, rot: -u * TAU });
    } else {
      const hop = me.state === 'cheer' ? Math.abs(Math.sin(me.t * 9)) * 26 : me.state === 'reel' ? Math.sin(Math.min(1, me.t / 0.45) * Math.PI) * 20 : 0;
      Object.assign(me, { x: c - GAP / 2 + me.dx, y: MAT + W.footOf(mp) + hop, rot: me.state === 'reel' ? 0.25 : me.off > 0 ? Math.sin(me.t * 30) * 0.06 : 0 });
    }
    const far = (k - 1) * 110;                              // a big one's bill reaches further: he stands back a little
    if (him.state === 'out') {                              // flung over the far ropes, off into the town
      const u = him.t / 1.1;
      Object.assign(him, { x: him.x0 + 300 * u, y: him.y0 + 760 * u - 420 * u * u, rot: him.t * 10 });
    } else if (him.state === 'enter') {                     // a leap in over the ropes
      const u = Math.min(1, him.t / ENTER), tx = c + GAP / 2 + far;
      Object.assign(him, { x: lerp(him.x0, tx, u), y: lerp(him.y0, MAT, u) + W.footOf(hp) * k + Math.sin(u * Math.PI) * 300, rot: 0 });
    } else {
      const hop = him.state === 'win' ? Math.abs(Math.sin(him.t * 8)) * 30 : him.state === 'wind' || him.state === 'recoil' ? Math.min(1, him.t / 0.15) * 14 : 0;
      Object.assign(him, { x: c + GAP / 2 + far - him.dx, y: MAT + W.footOf(hp) * k + hop, rot: him.state === 'skid' ? -0.2 : him.whiff && him.state === 'stun' && him.t < 0.3 ? 0.18 : 0 });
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
    W.tile(W.key('wall'), M.wall.h * M.wall.scale, 0);       // the dojo's own wall and house (its paint)
    const top = 298, h = (sea.h - top) * sea.scale, ww = sea.w * sea.scale, y = W.Y(3);     // its rows under the pool's floor
    for (let wx = Math.floor(W.vl / ww) * ww; wx < W.vr; wx += ww) ctx.drawImage(D.IM.sea, 0, top, sea.w, sea.h - top, W.X(wx), y, ww * s + 1, h * s);
    ctx.fillStyle = 'rgb(' + sea.bottom + ')'; ctx.fillRect(0, y + h * s - 1, D.W, D.H);
    ctx.fillStyle = '#1a1420'; ctx.fillRect(x, W.Y(44.5), D.W - x, 42 * s);              // as thick as the dojo's: ink, top, ink
    ctx.fillStyle = 'rgb(196,188,198)'; ctx.fillRect(x, W.Y(36.5), D.W - x, 26 * s);
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, x, D.H); ctx.clip();                                   // not the pool's ladder
    ctx.drawImage(D.IM[W.key('cliff')], W.X(cm.x0), W.Y(cm.y0), cm.w * s, cm.h * s);
    ctx.restore();
    if (D.tall) W.spr('sign', -150, W.GROUND - 2, 0.72); else W.spr('sign', -229, W.GROUND - 2, 1);
    W.spr('wr_back', X0, W.DECK);
  }
  function rivalDuck() {
    const o = him;
    ctx.save();
    ctx.translate(W.X(o.x), W.Y(o.y)); ctx.rotate(o.rot); ctx.scale(-o.size, o.size);       // he faces our duck
    W.drawDuckUI(0, 0, o.pose, W.cam.s, o.look);
    ctx.restore();
  }
  function headOf(o) {                                      // the middle of his head, in the world (he faces left)
    const h = D.A.meta.duck.head[o.pose];
    return { x: o.x - h[0] * o.size, y: o.y - h[1] * o.size };
  }
  function world() {
    const flying = (o) => o.state === 'out' || o.state === 'enter';
    if (!flying(him)) rivalDuck();
    if (me.state !== 'out') W.drawDuck(me.x, me.y, me.pose, me.rot, SAVE.wear);
    W.spr('wr_front', X0, W.DECK);
    if (flying(him)) rivalDuck();
    if (me.state === 'out') W.drawDuck(me.x, me.y, me.pose, me.rot, SAVE.wear);
    const h = headOf(him), s = W.cam.s, up = h.y + 110;
    if (him.state === 'wind' || him.state === 'recoil') {   // he rears up: hold now
      const k = Math.min(1, him.t / 0.12), slam = him.move === 'slam', sign = him.move === 'double' && him.state === 'wind' ? '!!' : '!';
      D.text(sign, W.X(h.x) + (slam ? Math.sin(D.t * 60) * 5 : 0), W.Y(up) + Math.sin(D.t * 40) * 3,
        (slam ? 150 : 120) * s * (0.4 + 0.6 * W.easeOutBack(k)), slam ? '#ff6a5a' : '#ffd640');
    }
    if (him.state === 'gwind' || him.state === 'glunge') {   // he goes for a grab: let go now
      const k = Math.min(1, him.t / 0.12);
      W.spr('no_hold', h.x, up + 5 + Math.sin(D.t * 14) * 4, 1.05 * (0.4 + 0.6 * W.easeOutBack(k)), Math.sin(D.t * 9) * 0.08);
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
    stats: { ringouts: 'RING-OUTS', blocks: 'BLOCKS', slips: 'GRABS DODGED', flawless: 'FLAWLESS ROUNDS' },
    how: [['ic_wrestle', 'PUSH HIM OUT OF THE RING'], ['ic_hand', 'HOLD WHEN HE REARS UP'], ['no_hold', 'LET GO WHEN HE GRABS', 0.62],
      ['ic_play', 'LET GO WHILE HE\'S DIZZY'], ['ic_star', 'QUICK SHOVES SCORE 2'], ['ic_retry', 'DON\'T HOLD ALL THE TIME']],
    lesson: lesson, scene: scene,
    start: start, revive: revive, down: down, up: up, update: update, world: world, hud: hud, idle: idle,
    pause() { held = false; if (me.state === 'brace') Object.assign(me, { state: 'stand', t: 0 }); },
    test: { T: T, RIVALS: RIVALS, STYLES: STYLES, me: me, him: him, MID: MID, TRAVEL: TRAVEL, GAP: GAP },
  });
})();

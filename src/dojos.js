/* Duck Dunk Diving - the dojos and their coaches. It starts at the old dojo, whose race is against Robo-Duck. Winning a
   dojo's race opens the next dojo, on another side of town: its own race (a faster rival, and the lessons' extras in the
   way) and its own coach. Any coach met so far can train the duck, and each new one makes one game train him 50% faster
   (the old duck, his first coach, trains him as he always did).
   A dojo is the old yard in other paint at another time of day (world.js's W.setLook, the images of tools/more_art.py). */
(function () {
  'use strict';
  const D = window.DDD, W = D.world, AU = D.audio, ctx = D.ctx, S = D.shell, SAVE = S.SAVE;

  // ---------------------------------------------------------------- who and where
  // the race's rival: look is the duck he is (as SAVE.wear), robo: Robo-Duck's own drawings. tag: his name on the race's bar
  const RIVALS = (D.RIVALS = {
    robo: { name: 'ROBO-DUCK', tag: 'ROBO', robo: true },
    pink: { name: 'PINK PANIC', tag: 'PINK', look: { skin: 'pink', face: 'mask_blue' } },
    night: { name: 'NIGHT DUCK', tag: 'NIGHT', look: { skin: 'ninja', face: 'mask_green' } },
    beak: { name: 'GOLDEN BEAK', tag: 'BEAK', look: { skin: 'gold', face: 'mask_black' } },
  });
  // pace: the rival's times against Robo-Duck's. legs: the tier the race's swim and bike are played at (the lessons'
  // D.kit.tier()); dive: the score the finish dive is played at (how much its ring moves, its wind). extras: the lessons'
  // things further on (boxes, gulls, fish ...) in the race too. prize: bread for a win
  const DOJOS = (D.DOJOS = [
    { id: 'old', name: 'OLD DOJO', look: {}, rival: 'robo', coach: 'old', pace: 1, legs: 0, dive: 5, extras: false, prize: 25 },
    { id: 'harbor', name: 'HARBOR DOJO', look: { id: 'harbor', sun: 'high' }, rival: 'pink', coach: 'captain', pace: 0.96, legs: 1, dive: 7, extras: true, prize: 40 },
    { id: 'neon', name: 'NEON DOJO', look: { id: 'neon', sun: 'moon', clouds: 0.25 }, rival: 'night', coach: 'grande', pace: 0.92, legs: 2, dive: 9, extras: true, prize: 60 },
    { id: 'gold', name: 'GOLDEN DOJO', look: { id: 'gold' }, rival: 'beak', coach: 'ace', pace: 0.88, legs: 3, dive: 11, extras: true, prize: 100 },
  ]);
  // game: the one he trains 50% faster in. hi: what he says the first time he trains the duck. go: his lines as a run starts
  const COACHES = (D.COACHES = [
    { id: 'old', name: 'OLD DUCK', game: null, go: ['AGAIN! FROM THE TOP!', 'SHOW ME, KID.', 'THE TRIATHLON WON\'T WAIT!'] },
    { id: 'captain', name: 'CAPTAIN', game: 'swim', hi: 'AHOY, KID! I\'M THE CAPTAIN.|WITH ME, SWIM TRAINS +50%!',
      go: ['FULL SPEED AHEAD!', 'ALL HANDS ON DECK!', 'STEADY AS SHE GOES.'] },
    { id: 'grande', name: 'EL GRANDE', game: 'wrestle', hi: 'HOLA! I AM EL GRANDE!|WITH ME, WRESTLE TRAINS +50%!',
      go: ['VAMOS, KID!', 'SHOW ME YOUR POWER!', 'NO PAIN, NO GLORY!'] },
    { id: 'ace', name: 'ACE', game: 'bike', hi: 'I\'M ACE. KEEP UP, KID!|WITH ME, BIKE TRAINS +50%!',
      go: ['TICK TOCK, KID!', 'FASTER! ALWAYS FASTER!', 'BEAT THE CLOCK!'] },
  ]);
  const BONUS = 0.5;

  const num = S.num;
  const dojo = (id) => DOJOS.find((d) => d.id === id) || DOJOS[0];
  const coachOf = (id) => COACHES.find((c) => c.id === id) || COACHES[0];
  const winsKey = (d) => 'race_wins_' + d.id;
  const before = (d) => DOJOS[DOJOS.indexOf(d) - 1] || null;
  const next = (d) => DOJOS[DOJOS.indexOf(d) + 1] || null;
  const isOpen = (d) => !before(d) || num(winsKey(before(d))) > 0;       // open once the race of the one before it is won
  const homeOf = (c) => DOJOS.find((d) => d.coach === c.id);
  const met = (c) => isOpen(homeOf(c));                                   // a coach is met with his dojo
  const here = () => dojo(SAVE.dojo);
  const coach = () => coachOf(SAVE.coach);
  const gameName = (id) => (D.games.find((g) => g.id === id) || { name: String(id).toUpperCase() }).name;
  const perk = (c) => (c.game ? '+' + BONUS * 100 + '% ' + gameName(c.game) + ' SKILL' : 'NO SKILL BONUS');
  const spriteOf = (c, pose) => (c.id === 'old' ? pose : 'coach_' + c.id + '_' + pose.replace('old_', ''));

  // the dojo's own scenery: its paint, its time of day
  function show() { W.setLook(here().look); }
  D.on('boot', () => {
    // a save from before the dojos: every race won so far was won at the old dojo
    if (!num(winsKey(DOJOS[0])) && num('race_wins')) SAVE.stats[winsKey(DOJOS[0])] = num('race_wins');
    if (!isOpen(here())) SAVE.dojo = DOJOS[0].id;
    if (!met(coach())) SAVE.coach = COACHES[0].id;
    SAVE.told['dojo_' + DOJOS[0].id] = SAVE.told['coach_' + COACHES[0].id] = true;
    show();
  });

  // go to another dojo. The first time there, its coach takes over (he can be swapped back on the COACHES page)
  function travel(d) {
    const first = !SAVE.told['dojo_' + d.id];
    if (d.id !== SAVE.dojo) {
      SAVE.dojo = d.id;
      if (first) { SAVE.told['dojo_' + d.id] = true; SAVE.coach = d.coach; }
      S.save();
      show();
      AU.play('buy');
      D.emit('dojo', { dojo: d.id, first: first });
    }
    S.setMode('train');
    if (first && d.coach !== COACHES[0].id) S.toast('NEW COACH: ' + coachOf(d.coach).name + '!');
    else S.toast('WELCOME TO THE ' + d.name + '!');
  }
  function pick(c, b) {
    if (!met(c)) return S.refuse(b, 'WIN THE ' + before(homeOf(c)).name + '\'S RACE');
    if (c.id === SAVE.coach) return;
    SAVE.coach = c.id;
    S.save();
    AU.play('buy');
    S.toast(c.name + ': ' + perk(c));
    D.emit('coach', { coach: c.id });
  }

  // ---------------------------------------------------------------- what the shell and the race ask
  D.dojos = {
    DOJOS: DOJOS, COACHES: COACHES, RIVALS: RIVALS, BONUS: BONUS,
    here: here, coach: coach, next: next, isOpen: isOpen, met: met, travel: travel, winsKey: winsKey,
    rival: () => RIVALS[here().rival],
    bonus: (game) => (coach().game === game ? BONUS : 0),               // his coach's share on top of a run's skill
    sprite: (pose) => spriteOf(coach(), pose),
    // the training page's line under the dojo's name: his coach's bonus, else what to win here (null: the old line)
    line() {
      const c = coach(), d = here(), n = next(d);
      if (c.game) return 'COACH ' + c.name + ': ' + perk(c);
      if (d === DOJOS[0]) return null;
      return n ? 'WIN THE RACE HERE TO OPEN THE ' + n.name : 'THE LAST DOJO: BEAT ' + RIVALS[d.rival].name + '!';
    },
    // a new coach's hello, the first time he trains the duck (once)
    hello() {
      const c = coach();
      if (!c.hi || SAVE.told['hi_' + c.id]) return null;
      SAVE.told['hi_' + c.id] = true;
      S.save();
      return c.hi;
    },
    // something new behind a button: a dojo not visited yet, a coach not looked at yet
    news: (what) => (what === 'dojo' ? DOJOS.some((d) => isOpen(d) && !SAVE.told['dojo_' + d.id])
      : COACHES.some((c) => met(c) && !SAVE.told['coach_' + c.id])),
  };

  // ---------------------------------------------------------------- the DOJOS page: where to train and race
  const dojos = {
    layout() {
      const P = S.page(dojos), cols = D.tall ? 2 : DOJOS.length, rows = Math.ceil(DOJOS.length / cols);
      dojos.btns = S.grid(DOJOS, P.left + 50, P.right - 50, P.top + 232, P.bottom - 172, cols, rows, 1.6, drawDojo, (d) => {
        if (isOpen(d)) return travel(d);
        S.refuse(dojos.btns.find((b) => b.item === d), 'WIN THE ' + before(d).name + '\'S RACE');
      });
      dojos.btns.push(S.Btn({ x: dojos.cx, y: P.bottom - 94, w: Math.min(440, dojos.pw - 160), h: 112, color: 'orange', icon: 'check', label: 'OK',
        size: 42, on: () => S.setMode('train') }));
    },
    draw() {
      S.drawPage(dojos, 'DOJOS', () => {
        const s = 'WIN A DOJO\'S RACE TO OPEN THE NEXT ONE';
        D.text(s, dojos.cx, dojos.cy - dojos.ph / 2 + 176, S.fit(s, 36, dojos.pw - 120), '#ffffff');
      });
    },
  };
  // a dojo's card: a picture of it (its sky and town, the rival in front), its name, its race and coach, and where he is
  function drawDojo(b) {
    const d = b.item, open = isOpen(d), on = d.id === SAVE.dojo, c = S.cardBox(b, on ? 'card_sel' : open ? 'card' : 'card_lock');
    const u = Math.min(c.w / 376, c.h / 600), pad = 22 * u, px = c.x - c.w / 2 + pad, pw = c.w - 2 * pad, py = c.y + pad, ph = c.h * 0.4;
    postcard(d, px, py, pw, ph, open ? 1 : 0.5);
    rivalPic(RIVALS[d.rival], px + pw * 0.74, py + ph - 8 * u, ph / 300, open ? 1 : 0.5);
    ctx.strokeStyle = '#1a1420'; ctx.lineWidth = 6 * u; ctx.strokeRect(px, py, pw, ph);
    const tw = c.w - 40 * u, col = open ? '#ffffff' : '#d6d0e2';
    D.text(d.name, c.x, c.y + c.h * 0.52, S.fit(d.name, 50 * u, tw), col);
    const race = 'RACE: ' + RIVALS[d.rival].name, who = 'COACH: ' + coachOf(d.coach).name;
    D.text(race, c.x, c.y + c.h * 0.62, S.fit(race, 32 * u, tw), '#9fd8ff');
    D.text(who, c.x, c.y + c.h * 0.7, S.fit(who, 32 * u, tw), '#9fd8ff');
    let lines = [];
    if (on) lines = ['YOU TRAIN HERE'];
    else if (open) lines = [SAVE.told['dojo_' + d.id] ? 'TAP TO GO' : 'NEW! TAP TO GO'];
    else lines = ['WIN THE', before(d).name + '\'S RACE'];
    lines.forEach((l, i) => D.text(l, c.x, c.y + c.h * (lines.length > 1 ? 0.81 + i * 0.07 : 0.84), S.fit(l, 34 * u, tw), on ? '#4fae3a' : '#ffd640'));
    if (open) D.text('WINS ' + num(winsKey(d)), c.x, c.y + c.h * 0.93, S.fit('WINS 00', 28 * u, tw), '#6b6480');
  }
  // the dojo's sky down to the skyline, world y 160 to 760, in a box
  function postcard(d, x, y, w, h, a) {
    const id = d.look.id, key = (n) => (id && D.A.meta[n + '_' + id] ? n + '_' + id : n);
    const sm = D.A.meta[key('sky')], cm = D.A.meta.city, k = h / 600, worldW = w / k;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    ctx.fillStyle = 'rgb(' + sm.top + ')'; ctx.fillRect(x, y, w, h);
    const r0 = (sm.y0 + sm.h * sm.scale - 760) / sm.scale;                                   // the sky picture's row at y 760
    ctx.drawImage(D.IM[key('sky')], 0, r0, worldW / sm.scale, sm.h - r0, x, y, w, (sm.h - r0) * sm.scale * k);
    ctx.fillStyle = 'rgb(' + sm.bottom + ')'; ctx.fillRect(x, y + (760 - sm.y0) * k - 1, w, h);
    const sun = d.look.sun || 'low', sx = x + w * 0.3;
    if (sun === 'moon') D.spr('moon', sx, y + (760 - 640) * k, k * 0.9, k * 0.9, 0, a);
    else D.spr('sun', sx, y + (760 - (sun === 'high' ? 680 : 470)) * k, k * 0.8, k * 0.8, 0, a);
    const ci = D.IM[key('city')], top = cm.y0 + cm.h * cm.scale;
    ctx.drawImage(ci, 120 + DOJOS.indexOf(d) * 160, 0, worldW / cm.scale, (top - 160) / cm.scale, x, y + (760 - top) * k, w, (top - 160) * k);
    ctx.restore();
  }
  // the rival standing at (x, y), facing left; sc: his size
  function rivalPic(rv, x, y, sc, a) {
    ctx.save();
    ctx.globalAlpha = a;
    if (rv.robo) D.spr('robo', x, y - D.A.meta.robo.foot * sc, -sc, sc);
    else {
      ctx.translate(x, y - W.footOf('stand') * sc); ctx.scale(-1, 1);
      W.drawDuckUI(0, 0, 'stand', sc, Object.assign({ hat: 'none', neck: 'none', back: 'none' }, rv.look));
    }
    ctx.restore();
  }

  // ---------------------------------------------------------------- the COACHES page: who trains him
  const coaches = {
    layout() {
      const P = S.page(coaches), cols = D.tall ? 2 : COACHES.length, rows = Math.ceil(COACHES.length / cols);
      coaches.btns = S.grid(COACHES, P.left + 50, P.right - 50, P.top + 232, P.bottom - 172, cols, rows, 1.6, drawCoachCard,
        (c) => pick(c, coaches.btns.find((b) => b.item === c)));
      coaches.btns.push(S.Btn({ x: coaches.cx, y: P.bottom - 94, w: Math.min(440, coaches.pw - 160), h: 112, color: 'orange', icon: 'check', label: 'OK',
        size: 42, on: () => S.setMode('train') }));
      COACHES.forEach((c) => { if (met(c)) SAVE.told['coach_' + c.id] = true; });     // seen now
    },
    draw() {
      S.drawPage(coaches, 'COACHES', () => {
        const s = 'A COACH TRAINS ONE GAME ' + BONUS * 100 + '% FASTER';
        D.text(s, coaches.cx, coaches.cy - coaches.ph / 2 + 176, S.fit(s, 36, coaches.pw - 120), '#ffffff');
      });
    },
  };
  // a coach's card: him on his bucket (cheering if he is the one), his name, his game, and how to get him
  function drawCoachCard(b) {
    const c = b.item, ok = met(c), on = c.id === SAVE.coach, box = S.cardBox(b, on ? 'card_sel' : ok ? 'card' : 'card_lock');
    const u = Math.min(box.w / 376, box.h / 600), sc = 1.05 * u, gy = box.y + box.h * 0.44, a = ok ? 1 : 0.4;
    const pose = on ? (D.t % 2.4 < 1.2 ? 'old_cheer' : 'old_talk') : 'old_sit';
    D.spr('bucket', box.x, gy, sc, sc, 0, a);
    D.spr(spriteOf(c, pose), box.x, gy - (54 + W.footOf('old_sit') - 4) * sc, sc, sc, 0, a);
    const tw = box.w - 40 * u;
    D.text(c.name, box.x, box.y + box.h * 0.55, S.fit(c.name, 52 * u, tw), ok ? '#ffffff' : '#d6d0e2');
    const g = D.games.find((x) => x.id === c.game);
    if (g) {                                                 // his game's icon, then +50% SWIM, SKILL under it
      const sk = '+' + BONUS * 100 + '% ' + g.name, sz = S.fit(sk, 34 * u, tw - 60 * u), sw = D.textW(sk, sz) + 54 * u;
      D.spr('ic_' + g.icon, box.x - sw / 2 + 20 * u, box.y + box.h * 0.65, 0.6 * u, 0.6 * u, 0, a);
      D.text(sk, box.x + 27 * u, box.y + box.h * 0.65, sz, '#9fd8ff');
      D.text('SKILL', box.x, box.y + box.h * 0.735, 30 * u, '#9fd8ff');
    } else ['YOUR FIRST', 'COACH'].forEach((l, i) => D.text(l, box.x, box.y + box.h * (0.65 + i * 0.085), S.fit(l, 32 * u, tw), '#9fd8ff'));
    const lines = on ? ['YOUR COACH'] : ok ? ['TAP TO PICK'] : ['AT THE', homeOf(c).name];
    lines.forEach((l, i) => D.text(l, box.x, box.y + box.h * (lines.length > 1 ? 0.835 + i * 0.085 : 0.87), S.fit(l, 34 * u, tw), on ? '#4fae3a' : '#ffd640'));
  }

  S.PAGES.dojos = dojos;
  S.PAGES.coaches = coaches;
})();

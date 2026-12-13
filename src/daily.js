/* Duck Dunk Diving - a reason to come back each day.
   DAILY BREAD: a gift for each day of play, seven steps that grow, then round again. A missed day never takes a step back.
   DAILY GOALS: three a day from the games that are open, sized to the level there, with bread for each and more for all three.
   A goal counts one of the shell's counters from the moment it was set, or a score in one run. New ones come at midnight. */
(function () {
  'use strict';
  const D = window.DDD, S = D.shell, AU = D.audio, AD = D.ads, W = D.world, ctx = D.ctx;
  const { G, R, SAVE, Btn, drawBtn, panel, popIn, uiScale, fit, bar, cardBox, toast, after, save, num, stat } = S;
  const GIFT = [20, 30, 40, 50, 60, 80, 120];          // DAILY BREAD, step by step
  const PAY = [20, 30, 40], ALL = 50;                  // bread for an easy, a middling and a hard goal, and for all three
  // a kind of goal: the game it needs open (none: any game), what it counts (a counter, or score: one run's score in that game),
  // n: [at level 1, more per level, at most], tier: 0..2 how hard (its bread)
  const KINDS = [
    { id: 'dunks', game: 'dive', stat: 'dunks', n: [6, 2, 20], tier: 0, text: 'DUNK {n} TIMES' },
    { id: 'perfect', game: 'dive', stat: 'perfect', n: [2, 0.5, 6], tier: 1, text: '{n} PERFECT DUNKS' },
    { id: 'dive_score', game: 'dive', score: true, n: [4, 1.2, 16], tier: 2, text: 'SCORE {n} IN DIVE' },
    { id: 'dodges', game: 'swim', stat: 'dodges', n: [15, 4, 60], tier: 0, text: 'DODGE {n} JUNK' },
    { id: 'close', game: 'swim', stat: 'close', n: [3, 1, 10], tier: 1, text: '{n} CLOSE CALLS' },
    { id: 'swim_score', game: 'swim', score: true, n: [7, 2.5, 35], tier: 2, text: 'SCORE {n} IN SWIM' },
    { id: 'jumps', game: 'bike', stat: 'jumps', n: [6, 2, 25], tier: 0, text: 'JUMP {n} ROOFS' },
    { id: 'flips', game: 'bike', stat: 'flips', n: [2, 0.6, 8], tier: 1, text: 'LAND {n} FLIPS' },
    { id: 'bike_score', game: 'bike', score: true, n: [4, 1.5, 20], tier: 2, text: 'SCORE {n} IN BIKE' },
    { id: 'ringouts', game: 'wrestle', stat: 'ringouts', n: [4, 1, 12], tier: 1, text: '{n} RING-OUTS' },
    { id: 'blocks', game: 'wrestle', stat: 'blocks', n: [5, 1.5, 15], tier: 0, text: 'BLOCK {n} CHARGES' },
    { id: 'race', game: 'race', stat: 'race_wins', n: [1, 0, 1], tier: 2, text: 'BEAT ROBO-DUCK', won: true },
    { id: 'runs', stat: 'runs', n: [5, 0, 5], tier: 0, text: 'PLAY {n} RUNS' },
    { id: 'bread', stat: 'bread', n: [15, 0, 15], tier: 0, text: 'FIND {n} BREAD' },
  ];
  const KIND = {};
  KINDS.forEach((k) => { KIND[k.id] = k; });
  const ICON = { dive: 'ic_fly', swim: 'ic_swim', bike: 'ic_bike', wrestle: 'ic_wrestle', race: 'ic_race' };

  // day: the date the goals are for; goals: [{ k, n, base (the counter then), got (best score today), done }], all: the
  // three paid; gift: the next step of DAILY BREAD, got: the day it was last taken, shown: the day it last popped up
  Object.assign(SAVE, { daily: {} });
  D.now = D.now || (() => Date.now());                 // tests move the clock
  const dayOf = (t) => { const d = new Date(t); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
  const today = () => dayOf(D.now());
  function leftToday() {                               // until midnight, as 5H 20M
    const d = new Date(D.now()), m = Math.max(1, Math.ceil((new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1) - d) / 60000));
    return (m >= 60 ? Math.floor(m / 60) + 'H ' : '') + (m % 60) + 'M';
  }
  function seeded(str) {                               // the same goals all day long
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
    return () => { h += 0x6d2b79f5; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const open = (id) => { const g = D.games.find((x) => x.id === id); return g && S.isOpen(g); };
  const target = (k) => {
    if (k.score) {                                     // about 60% of the best score, inside the kind's range
      const best = num(k.game + '_best');
      return Math.round(Math.min(k.n[2], Math.max(k.n[0] + k.n[1] * (S.level(k.game) - 1), best * 0.6)));
    }
    return Math.round(Math.min(k.n[2], k.n[0] + k.n[1] * ((k.game ? S.level(k.game) : 1) - 1)));
  };
  function newGoals(day) {
    const rnd = seeded(day + (SAVE.track && SAVE.track.id || '')), ok = KINDS.filter((k) => (!k.game || open(k.game)) && (!k.won || num('race_wins') > 0));
    for (let i = ok.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = ok[i]; ok[i] = ok[j]; ok[j] = t; }
    // one goal per game while there are games enough, at most one for any game; then whatever is left
    const pick = [], games = {};
    for (const k of ok) if (pick.length < 3 && !games[k.game || 'any']) { pick.push(k); games[k.game || 'any'] = true; }
    for (const k of ok) if (pick.length < 3 && pick.indexOf(k) < 0) pick.push(k);
    pick.sort((a, b) => a.tier - b.tier);
    return pick.map((k) => ({ k: k.id, n: target(k), base: k.stat ? num(k.stat) : 0, got: 0, done: false }));
  }
  // a new day: new goals, and one more day played
  function roll() {
    const d = SAVE.daily, day = today();
    if (d.day === day && Array.isArray(d.goals)) return d;
    if (typeof d.gift !== 'number') d.gift = 0;
    Object.assign(d, { day: day, goals: newGoals(day), all: false });
    stat('days', 1);
    save();
    if (D.emit) D.emit('newday', { days: num('days') });
    return d;
  }
  const prog = (g) => { const k = KIND[g.k]; return Math.max(0, Math.min(g.n, k.score ? g.got : num(k.stat) - g.base)); };
  const text = (g) => KIND[g.k].text.replace('{n}', g.n);
  const pay = (g) => PAY[KIND[g.k].tier];
  const giftReady = () => roll() && SAVE.daily.got !== today();
  D.daily = { roll: roll, today: today, prog: prog, text: text, KINDS: KINDS, GIFT: GIFT, ready: giftReady };

  // ---------------------------------------------------------------- after a run: what it did for today's goals
  D.on('bank', (e) => {
    const d = roll();
    for (const g of d.goals) {
      const k = KIND[g.k];
      if (k.score && k.game === e.game) g.got = Math.max(g.got || 0, R.score);
      if (g.done || prog(g) < g.n) continue;
      g.done = true;
      SAVE.bread += pay(g);
      stat('goals', 1);
      R.news.unshift('GOAL DONE! +' + pay(g));
      D.emit('goal', { goal: g.k, n: g.n, bread: pay(g), game: k.game || 'any' });
    }
    if (!d.all && d.goals.every((g) => g.done)) {
      d.all = true;
      SAVE.bread += ALL;
      R.news.unshift('ALL GOALS DONE! +' + ALL);
      D.emit('goals_all', { bread: ALL });
    }
  });
  D.on('run', roll);                                  // (and the home screen, below: so a new player's goals come after their id)
  // DAILY BREAD pops up once a day on the home screen, from the first time back home after the story
  D.on('mode', (m) => {
    if (m !== 'home') return;
    const d = roll();
    if (!SAVE.intro || !giftReady() || d.shown === today()) return;
    d.shown = today(); save();
    after(0.6, () => { if (G.mode === 'home' && !G.overlay && !AD.busy) S.openOverlay('daily'); });
  });
  // the line on the game-over panel: the game this one opens, else today's goal for it, else how close the best was
  D.overTip = function (game) {
    const d = roll(), best = num(game.id + '_best');
    const next = S.lessons().find((x) => !x.soon && x.need && !S.isOpen(x) && x.need.stat === game.id + '_best');
    if (next) return next.name + ' OPENS AT ' + next.need.n + '. BEST: ' + best;
    const g = d.goals.find((x) => !x.done && KIND[x.k].game === game.id) || d.goals.find((x) => !x.done && !KIND[x.k].game);
    if (g) return 'DAILY: ' + text(g) + '  ' + prog(g) + '/' + g.n;
    if (R.score > 0 && R.score < best && R.score >= best * 0.6) return 'SO CLOSE! ' + (best - R.score + 1) + ' MORE FOR A NEW BEST';
    return '';
  };

  // ---------------------------------------------------------------- the DAILY button on the home screen
  const home = S.PAGES.home, layHome = home.layout;
  const btn = Btn({ color: 'blue', icon: 'star', label: 'DAILY', w: 320, h: 100, size: 36, on: () => S.openOverlay('daily'),
    draw(b) {
      const d = roll(), n = d.goals.filter((g) => g.done).length;
      b.label = 'DAILY ' + n + '/' + d.goals.length;
      b.size = fit(b.label, 36, b.w - 118);             // the star, a gap and a margin each side
      drawBtn(Object.assign({}, b, { draw: null }));
      if (giftReady()) badge(b.x + b.w * b.sc / 2 - 6, b.y - b.h * b.sc / 2 + 6);
    } });
  function badge(x, y) {                               // a red dot with a ! that bobs: something to take
    const s = 1 + Math.sin(D.t * 6) * 0.08;
    ctx.beginPath(); ctx.arc(x, y, 26 * s, 0, Math.PI * 2);
    ctx.fillStyle = '#e8463c'; ctx.fill(); ctx.lineWidth = 6; ctx.strokeStyle = '#1a1420'; ctx.stroke();
    D.text('!', x, y + 1, 34 * s, '#ffffff');
  }
  home.btns.push(btn);
  home.layout = function () {
    layHome();
    btn.sc = D.tall ? 1.15 : 1;
    if (D.tall) { btn.x = D.W - btn.w * 0.58 - 36; btn.y = home.ty + 222 * home.tsc + 116; return; }   // phones: under the title, in the sky
    btn.x = 340 + btn.w / 2; btn.y = 74;                                       // beside the level, over the tower
    if (btn.x + btn.w / 2 > home.tx - 470 * home.tsc) { btn.x = 36 + btn.w / 2; btn.y = D.H - 72; }  // no room: on the deck below
  };

  // ---------------------------------------------------------------- the DAILY panel
  const P = {
    layout() {
      roll();
      P.pw = D.tall ? 840 : Math.min(D.W - 50, 980); P.ph = Math.min(D.H - 40, 1040); P.cx = D.W / 2; P.cy = D.H / 2; P.u = uiScale(P.pw, P.ph);
      const y = P.cy + P.ph / 2 - 80, ready = giftReady(), n = GIFT[SAVE.daily.gift];
      if (ready) {
        const bw = (P.pw - 140) / 2;
        P.btns = [
          Btn({ x: P.cx - bw / 2 - 12, y: y, w: bw, h: 112, color: 'orange', icon: 'check', label: 'TAKE ' + n, size: 40, on: () => take(false) }),
          Btn({ x: P.cx + bw / 2 + 12, y: y, w: bw, h: 112, color: 'green', icon: 'tv', label: 'x2: ' + 2 * n, size: 40, on: twice }),
        ];
      } else P.btns = [Btn({ x: P.cx, y: y, w: 420, h: 112, color: 'orange', icon: 'check', label: 'OK', size: 42, on: () => { G.overlay = null; } })];
    },
    onKey() { P.btns[0].on(); },
    draw() {
      const d = roll(), top = P.cy - P.ph / 2, left = P.cx - P.pw / 2, right = P.cx + P.pw / 2, ready = giftReady();
      ctx.save(); popIn(P.cx, P.cy, G.ovT, P.u);
      panel(P.cx, P.cy, P.pw, P.ph);
      D.text('DAILY', P.cx, top + 86, 84, '#ffd640');
      // DAILY BREAD: seven cards, today's lit
      D.text('DAILY BREAD', left + 60, top + 178, 40, '#ffffff', 'left');
      const now = ready ? d.gift : (d.gift + GIFT.length - 1) % GIFT.length, gap = 10, cw = (P.pw - 80 - gap * 6) / 7, ds = fit('DAY 7', 26, cw - 14);
      GIFT.forEach((g, i) => {
        const x = left + 40 + cw / 2 + i * (cw + gap), y = top + 280, lit = i === now, got = i < now || (i === now && !ready);
        const c = cardBox({ x: x, y: y, w: cw, h: 140, state: lit && ready && Math.sin(D.t * 5) > 0 ? 'hover' : 'normal', shake: 0 },
          lit ? 'card_sel' : got ? 'card' : 'card_lock');
        D.text('DAY ' + (i + 1), x, c.y + 28, ds, lit ? '#ffffff' : '#d6d0e2');
        D.spr('bread', x, c.y + 74, 0.5, 0.5, 0, got ? 0.35 : 1);
        D.text(g, x, c.y + 116, fit(String(g), 32, cw - 16), got ? '#9a92ac' : '#ffd640');
        if (got) D.spr('ic_check', x, c.y + 74, 0.62);   // taken: a tick on the bread
      });
      // DAILY GOALS: three rows
      D.text('GOALS', left + 60, top + 400, 40, '#ffffff', 'left');
      D.text('NEW IN ' + leftToday(), right - 60, top + 400, 30, '#9fd8ff', 'right');
      d.goals.forEach((g, i) => {                       // icon, what to do and a bar under it, the bread (or a tick)
        const y = top + 494 + i * 128, k = KIND[g.k], t = text(g), tx = left + 150, bw = right - 190 - tx;
        D.nine(g.done ? 'card_sel' : 'card', left + 40, y - 58, P.pw - 80, 116, 0.6);
        if (k.game) D.spr(ICON[k.game], left + 96, y, 0.72); else D.spr(g.k === 'bread' ? 'bread' : 'ic_retry', left + 96, y, g.k === 'bread' ? 0.55 : 0.72);
        D.text(t, tx, y - 24, fit(t, 34, right - 200 - tx), '#ffffff', 'left');
        bar(tx + bw / 2, y + 26, bw, 32, prog(g) / g.n, prog(g) + '/' + g.n);
        if (g.done) D.spr('ic_check', right - 116, y, 0.75);
        else { D.spr('bread', right - 160, y, 0.46); D.text('+' + pay(g), right - 136, y + 2, 32, '#ffd640', 'left'); }
      });
      const all = 'ALL THREE: +' + ALL + ' BREAD';
      D.text(all, P.cx, top + 864, 34, d.all ? '#7ad25f' : '#ffd640');
      if (d.all) D.spr('ic_check', P.cx + D.textW(all, 34) / 2 + 40, top + 864, 0.5);
      P.btns.forEach(drawBtn);
      ctx.restore();
    },
  };
  S.OVERLAYS.daily = P;
  function take(twice) {
    const d = SAVE.daily, step = d.gift, n = GIFT[step] * (twice ? 2 : 1);
    SAVE.bread += n;
    d.got = today(); d.gift = (step + 1) % GIFT.length;
    save();
    AU.play('buy'); toast('+' + n + ' BREAD!');
    W.sparkles(W.DUCKX, W.GROUND + 120, 12);
    D.emit('gift', { step: step + 1, bread: n, twice: twice });
    P.layout();
  }
  function twice() {
    AD.rewarded((ok) => {
      D.emit('ad', { kind: 'gift', ok: ok });
      if (!ok) return toast('NO AD RIGHT NOW - TRY AGAIN');
      take(true);
    });
  }
})();

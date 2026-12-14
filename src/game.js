/* Duck Dunk Diving - the shell around the mini games: save data, levels, the old coach, buttons, menus, shop, ads.
   A mini game is one file in src/games/ that joins with D.addGame({...}); the README lists what it has to bring.
   The intro comic before the first run lives in story.js, the things to wear in items.js, the dojos and their coaches in
   dojos.js. */
(function () {
  'use strict';
  const D = window.DDD, ctx = D.ctx, W = D.world, AU = D.audio, AD = D.ads;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const eob = W.easeOutBack;

  // ---------------------------------------------------------------- save data
  // own: ids of bought or earned items, wear: the item per slot, stats: counters, told: games whose first lesson is done,
  // diff: the tier last picked in each game. dojo: where he trains (and races), coach: who trains him (dojos.js)
  const SAVE = { v: 2, bread: 0, own: [], wear: {}, stats: {}, told: {}, diff: {}, intro: false, sfx: true, music: true, vib: true, share: true,
    dojo: 'old', coach: 'old' };
  const item = (id) => D.ITEMS.find((it) => it.id === id);
  const owned = (it) => (!it.price && !it.need) || SAVE.own.indexOf(it.id) >= 0;
  // saves from when diving was the only game: one best score, and the glasses were hats
  function fromV1(s) {
    const hat = item(s.hat), wear = { skin: s.skin };
    if (hat) wear[hat.slot] = hat.id;
    return Object.assign({}, s, { v: 2, own: [].concat(s.hats || [], s.skins || []), wear: wear, told: { dive: !!s.tut },
      stats: { runs: s.runs || 0, dive_best: s.best || 0, dive_pts: s.best || 0 } });
  }
  function loadSave() {
    let s = D.store.get('save', null);
    if (s && typeof s === 'object') {
      if (!s.v) s = fromV1(s);
      const fits = (a, b) => a !== null && typeof a === typeof b && Array.isArray(a) === Array.isArray(b);
      for (const k in SAVE) if (fits(s[k], SAVE[k])) SAVE[k] = s[k];
    }
    for (const sl of D.SLOTS) {                        // never wear what is not there (any more) or not his
      const it = item(SAVE.wear[sl.id]);
      if (!it || it.slot !== sl.id || !owned(it)) SAVE.wear[sl.id] = sl.none ? 'none' : 'yellow';
    }
    AU.sfxOn = SAVE.sfx; AU.musicOn = SAVE.music; AU.apply();
  }
  const save = () => D.store.set('save', SAVE);
  function vibrate(p) { if (!SAVE.vib) return; try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) { /* blocked */ } }

  // ---------------------------------------------------------------- counters and levels
  // any name works as a counter; a game lists the ones to show in its `stats`. <game>_best and <game>_pts are kept for all
  const num = (id) => SAVE.stats[id] || 0;
  const stat = (id, n) => { SAVE.stats[id] = num(id) + n; };
  const record = (id, n) => { SAVE.stats[id] = Math.max(num(id), n); };
  const met = (need) => !need || num(need.stat) >= need.n;
  // every point scored in a game trains the duck in it: level 2 takes 10 points, 3 takes 30, 4 takes 60 ... 10 takes 450
  const ROBO = 10;                                      // Robo-Duck's level in everything
  const levelOf = (pts) => Math.floor((1 + Math.sqrt(1 + 0.8 * pts)) / 2);
  const level = (id) => levelOf(num(id + '_pts'));
  const toNext = (id) => { const l = level(id); return (num(id + '_pts') - 5 * l * (l - 1)) / (10 * l); };   // 0..1 of the way
  console.assert([0, 9, 10, 29, 30, 449, 450].map(levelOf).join() === '1,1,2,2,3,9,10', 'levels drifted');

  // ---------------------------------------------------------------- difficulty
  // a game's harder tiers open as he levels up in it (lv). Each starts further along the game's own climb (the games ask
  // D.kit.tier()) and trains him more: every point scored on it counts `skill` times towards his level
  const TIERS = (D.TIERS = [{ name: 'NORMAL', lv: 1, skill: 1 }, { name: 'HARD', lv: 2, skill: 2 }, { name: 'EXPERT', lv: 4, skill: 3 },
    { name: 'MASTER', lv: 6, skill: 4 }, { name: 'LEGEND', lv: 8, skill: 5 }]);
  const tiersOpen = (id) => TIERS.filter((t) => level(id) >= t.lv).length;
  const tierOf = (id) => clamp(Math.floor(+SAVE.diff[id]) || 0, 0, tiersOpen(id) - 1);   // the last one picked, if open

  // ---------------------------------------------------------------- state
  const GAMES = (D.games = []);
  D.addGame = (g) => { GAMES.push(g); };
  // the rest of the triathlon, shown as COMING SOON until a game with that id joins
  const SOON = [{ id: 'wrestle', name: 'WRESTLE', icon: 'wrestle', soon: true }];
  const lessons = () => GAMES.concat(SOON.filter((s) => !GAMES.some((g) => g.id === s.id)));
  const isOpen = (g) => !g.soon && met(g.need);
  let game = null;                                      // the one being played (or played last)
  const G = (D.game = { mode: 'boot', overlay: null, ovT: 0, modeT: 0, pressed: null, lock: 0, timers: [],
    toast: null, sessionRuns: 0, dt: 0, started: false });
  const R = {};                                         // the run: score, bread, time ... plus whatever the game puts in
  const after = (sec, fn) => G.timers.push({ t: sec, fn: fn });
  // other files listen in (daily goals, play stats) with D.on('<name>', fn). A listener's error never stops the game
  const hooks = {};
  D.on = (name, fn) => { (hooks[name] = hooks[name] || []).push(fn); };
  const emit = (D.emit = (name, data) => { (hooks[name] || []).forEach((fn) => { try { fn(data); } catch (e) { console.error(e); } }); });
  const toast = (msg) => { G.toast = { text: msg, t: 0 }; };
  function addBread(n) { SAVE.bread += n; R.bread += n; stat('bread', n); save(); }
  function learned() { if (!SAVE.told[game.id]) emit('lesson', game.id); SAVE.told[game.id] = true; save(); }

  // ---------------------------------------------------------------- the old coach on his bucket by the pool
  const coach = { x: -106, y: W.DECK + 54 + W.footOf('old_sit') - 4, say: null, sayT: 0, dur: 1, wait: 0, pose: 'old_sit' };
  // wait: he strikes the pose now, the bubble follows once the big DUNK! text has had its moment ('|' breaks a line)
  function say(text, pose, sec, wait) { Object.assign(coach, { say: text, pose: pose, wait: wait || 0, sayT: sec + (wait || 0), dur: sec + (wait || 0) }); }
  const lesson = () => (G.mode === 'play' && !SAVE.told[game.id] ? game.lesson() : null);
  function drawCoach() {
    let pose = coach.say ? coach.pose : lesson() ? 'old_talk' : 'old_sit';
    if (G.mode !== 'play') { const c = D.t % 4.2; pose = c > 3.0 && c < 4.0 ? 'old_sigh' : 'old_sit'; }  // home: the duck's flying fails
    const hop = coach.say ? Math.max(0, 1 - (coach.dur - coach.sayT) / 0.25) * 14 : 0;
    W.spr(D.dojos ? D.dojos.sprite(pose) : pose, coach.x, coach.y + Math.sin(D.t * 1.7) * 2 + hop, 1);   // whoever trains him
  }
  function drawSay() {
    const text = coach.say || lesson(), t = coach.dur - coach.sayT - coach.wait;
    if (!text || (coach.say && t < 0)) return;
    const ax = Math.max(30, W.X(coach.x + 44)), ay = W.Y(coach.y + 84);          // just above his brows; from the edge when he is out of sight
    const lines = text.split('|'), width = (size) => Math.max.apply(null, lines.map((l) => D.textW(l, size))) + 76;
    // over his head: under the score, or left of it (right of the pause button). No room for either: smaller, beside him
    // out of sight he calls after a duck who may be flying up there: over the flights, or ahead of them where that is too high
    const top = D.tall ? 262 : 200, far = ax === 30 && game.sayAbove;
    let size = 44, w = width(size), y = (far ? W.Y(far) + 50 : ay) - lines.length * size * 1.45 - 96;
    const ahead = far && y < top;
    if (ahead) y = top;
    const low = y >= top, free = D.W / 2 - 130 - w, side = !low && free < 130;
    if (side) { w = width(size = 36); y = ay - 70; }
    const h = lines.length * size * 1.45 + 46, x = side ? ax + 60 : ahead ? D.W - w - 16 : low ? clamp(ax - w * 0.3, 16, D.W - w - 16) : clamp(ax - w * 0.3, 130, free);
    const tx = clamp(ax + 10, x + 50, x + w - 50);
    y = Math.max(16, y);
    const k = coach.say ? Math.min(1, t / 0.2) : 1, s = 0.4 + 0.6 * eob(k);
    ctx.save();
    ctx.translate(ax, ay); ctx.scale(s, s); ctx.translate(-ax, -ay);
    ctx.beginPath();
    if (side) { ctx.moveTo(x + 14, y + 40); ctx.lineTo(x + 14, y + 86); ctx.lineTo(ax + 10, ay + 24); }
    else if (!ahead) { ctx.moveTo(tx - 26, y + h - 14); ctx.lineTo(tx + 20, y + h - 14); ctx.lineTo(ax, ay); }
    ctx.closePath();
    ctx.fillStyle = '#f0e6d0'; ctx.strokeStyle = '#1a1420'; ctx.lineWidth = 7; ctx.lineJoin = 'round';
    ctx.fill(); ctx.stroke();
    D.nine('card', x, y, w, h, 0.8);
    lines.forEach((l, i) => D.text(l, x + w / 2, y + 23 + size * 1.45 * (i + 0.5), size, '#1a1420'));
    ctx.restore();
  }

  // ---------------------------------------------------------------- buttons, panels and cards
  function Btn(o) {
    return Object.assign({ x: 0, y: 0, w: 300, h: 110, color: 'grey', label: '', icon: null, size: 40, draw: null,
      on: null, state: 'normal', wob: 0, shake: 0, sc: 1, ph: Math.random() * TAU }, o);
  }
  function hit(b, x, y) {
    const hw = (b.w * b.sc) / 2, hh = (b.h * b.sc) / 2;
    return x >= b.x - hw && x <= b.x + hw && y >= b.y - hh && y <= b.y + hh;
  }
  function drawBtn(b) {
    if (b.draw) return b.draw(b);
    const st = b.state, pr = st === 'pressed';
    const w = b.w * b.sc, h = b.h * b.sc;
    D.nine('btn_' + b.color + '_' + st, b.x - w / 2, b.y - h / 2, w, h, Math.min(1, h / 112));
    const cy = b.y - 6 * (h / 112) + (pr ? 7 * (h / 112) : 0);
    const size = b.size * b.sc;
    const tw = b.label ? D.textW(b.label, size) : 0;
    const iw = b.icon ? 58 * b.sc : 0, gap = b.icon && b.label ? 12 * b.sc : 0;
    let x = b.x - (tw + iw + gap) / 2;
    if (b.icon) { D.spr('ic_' + b.icon, x + iw / 2, cy, 0.82 * b.sc); x += iw + gap; }
    if (b.label) D.text(b.label, x + tw / 2, cy, size, '#ffffff');
  }
  // egg buttons: normal / hover / pressed sprites; a press makes the egg crack and rock on its bottom
  function drawEgg(b, pk) {
    if (b.wob > 0) b.wob = Math.max(0, b.wob - G.dt);
    const bob = Math.sin(D.t * 2.1 + b.ph) * 5;
    const st = b.wob > 0 ? 'pressed' : b.state;
    const sc = b.sc * (b.state === 'hover' && b.wob <= 0 ? 1.05 : 1) * (pk || 1);
    const rot = b.wob > 0 ? Math.sin((0.5 - b.wob) * 36) * 0.17 * (b.wob / 0.5) : 0;
    const base = 148 * sc;
    ctx.save();
    ctx.translate(b.x, b.y + bob + base);
    if (rot) ctx.rotate(rot);
    D.spr('egg_' + b.egg + '_' + st, 0, -base, sc, sc);
    ctx.restore();
  }
  function panel(cx, cy, w, h) {
    D.nine('panel_shadow', cx - w / 2 + 14, cy - h / 2 + 18, w, h);
    D.nine('panel', cx - w / 2, cy - h / 2, w, h);
  }
  // phones: centred panels are drawn bigger so buttons and text are thumb-sized (D.input maps taps back)
  const uiScale = (pw, ph) => (D.tall ? Math.min(1.3, (D.W - 30) / pw, (D.H - 60) / ph) : 1);
  function popIn(cx, cy, t, u) {
    const k = (t < 0.28 ? 0.6 + 0.4 * eob(t / 0.28) : 1) * (u || 1);
    ctx.translate(cx, cy); ctx.scale(k, k); ctx.translate(-cx, -cy);
  }
  function dim(a) { ctx.fillStyle = 'rgba(30,16,52,' + a + ')'; ctx.fillRect(0, 0, D.W, D.H); }
  const fit = (str, size, w) => Math.min(size, (size * w) / D.textW(str, size));    // the text size that fits into w
  // a bar centred on (x, y), filled to k = 0..1 (in green, or in fill), with a label on it
  function bar(x, y, w, h, k, label, fill) {
    const l = x - w / 2, t = y - h / 2, o = 6;
    ctx.fillStyle = '#1a1420'; ctx.fillRect(l - o, t - o, w + 2 * o, h + 2 * o);
    ctx.fillStyle = '#4a3f5c'; ctx.fillRect(l, t, w, h);
    ctx.fillStyle = fill || '#7ad25f'; ctx.fillRect(l, t, w * clamp(k, 0, 1), h);
    D.text(label, x, y, fit(label, h * 0.66, w - 20), '#ffffff');
  }
  // a big page (training, stats, shop); returns the edges of its panel
  function page(S) {
    S.pw = Math.min(D.W - (D.tall ? 40 : 80), 1660); S.ph = Math.min(D.H - (D.tall ? 90 : 64), 1880);
    S.cx = D.W / 2; S.cy = D.H / 2;
    return { left: S.cx - S.pw / 2, right: S.cx + S.pw / 2, top: S.cy - S.ph / 2, bottom: S.cy + S.ph / 2 };
  }
  function drawPage(S, title, inside) {
    dim(0.35);
    ctx.save(); popIn(S.cx, S.cy, G.modeT);
    panel(S.cx, S.cy, S.pw, S.ph);
    D.text(title, S.cx, S.cy - S.ph / 2 + 86, 84, '#ffd640');
    inside();
    S.btns.forEach(drawBtn);
    ctx.restore();
  }
  // card buttons in a grid that fills the box, each at most `ratio` times as high as wide
  function grid(list, x0, x1, y0, y1, cols, rows, ratio, draw, on) {
    const gap = 18, w = (x1 - x0 - gap * (cols - 1)) / cols, h = Math.min((y1 - y0 - gap * (rows - 1)) / rows, w * ratio);
    return list.map((it, i) => Btn({ item: it, w: w, h: h, draw: draw, on: () => on(it),
      x: x0 + w / 2 + (i % cols) * (w + gap), y: y0 + h / 2 + Math.floor(i / cols) * (h + gap) }));
  }
  // draws the empty card of a grid button and returns where it is now; u: how big its small parts are
  function cardBox(b, name) {
    if (b.shake > 0) b.shake = Math.max(0, b.shake - G.dt);
    const k = b.state === 'pressed' ? 0.95 : b.state === 'hover' ? 1.03 : 1;
    const sh = b.shake > 0 ? Math.sin(b.shake * 60) * 10 * (b.shake / 0.4) : 0;
    const w = b.w * k, h = b.h * k, u = Math.min(1, w / 220);
    D.nine(name, b.x - w / 2 + sh, b.y - h / 2, w, h, u);
    return { x: b.x + sh, y: b.y - h / 2, w: w, h: h, u: u };
  }
  function refuse(b, msg) { AU.play('nope'); toast(msg); b.shake = 0.4; }
  function hint(text, x, y, size, color) {               // a text near (x, y) that stays on the screen
    const w = D.textW(text, size);
    D.text(text, clamp(x, w / 2 + 24, D.W - w / 2 - 24), y, size, color);
  }
  D.ui = { Btn: Btn, drawBtn: drawBtn, hit: hit };              // the story's SKIP button uses these

  // ================================================================ HOME
  const home = {
    btns: [
      Btn({ draw: drawEgg, egg: 'play', w: 236, h: 296, on: () => (SAVE.intro ? setMode('train') : playStory(() => startRun('dive'))) }),
      Btn({ draw: drawEgg, egg: 'shop', w: 236, h: 296, on: () => setMode('shop') }),
      Btn({ draw: drawEgg, egg: 'settings', w: 236, h: 296, on: () => setMode('settings') }),
    ],
    layout() {
      const [play, shop, sett] = home.btns;
      let esc, gap, ey, cx;
      if (!D.tall) {
        const left = W.X(0) + 70, avail = D.W - left - 40;
        cx = left + avail / 2;
        home.tsc = Math.min(0.9, (avail - 30) / 1000, (D.H * 0.5) / 470);
        home.tx = cx;
        home.ty = 34 + 232 * home.tsc;
        const top = home.ty + 222 * home.tsc + 24;
        esc = clamp((D.H - top - 40) / 340, 0.55, 1.0);
        gap = Math.min(avail / 3.05, 290 * esc);
        ey = top + 160 * esc;
      } else {
        home.tsc = Math.min(0.96, (D.W - 50) / 1000);
        home.tx = D.W / 2;
        home.ty = Math.max(36 + 232 * home.tsc, W.Y(W.TOWER.t) * 0.5 + 30);
        const seaY = W.Y(0), room = D.H - seaY;
        esc = clamp((room - 50) / 350, 0.55, 1.0);
        gap = Math.min(D.W / 3.1, 300 * esc);
        ey = seaY + room / 2 + 6;
        cx = D.W / 2;
      }
      shop.x = cx - gap; play.x = cx; sett.x = cx + gap;
      play.y = ey; shop.y = sett.y = ey + 12 * esc;
      shop.sc = sett.sc = esc; play.sc = esc * 1.12;
    },
    draw() {
      const t = G.modeT, k = Math.min(1, t / 0.45);
      const ty = home.ty - (1 - eob(k)) * 520;
      D.spr('title', home.tx, ty + Math.sin(D.t * 1.3) * 4, home.tsc, home.tsc, Math.sin(D.t * 0.9) * 0.012);
      home.btns.forEach((b, i) => {
        if (!b.egg) return drawBtn(b);
        const ki = clamp((t - 0.15 - i * 0.09) / 0.35, 0, 1);
        if (ki > 0) drawEgg(b, ki < 1 ? 0.3 + 0.7 * eob(ki) : 1);
      });
      const m = 58;                                       // corners: his level over all games, and his bread
      D.spr('ic_star', m, m, 0.8);
      D.text('LV ' + GAMES.reduce((n, g) => n + level(g.id) - 1, 1), m + 42, m + 2, 46, '#ffd640', 'left');
      D.spr('bread', D.W - m, m, 0.72);
      D.text(SAVE.bread, D.W - m - 40, m + 2, 46, '#ffffff', 'right');
    },
  };
  function homePose(t) {
    const c = t % 4.2;
    if (c < 0.9) return { pose: c > 0.55 && c < 0.66 ? 'blink' : 'stand', dx: 0, dy: 0, rot: Math.sin(c * 6) * 0.03 };
    if (c < 1.25) return { pose: 'crouch', dx: 0, dy: 0, rot: 0 };
    if (c < 3.0) {
      const k = c - 1.25;
      return { pose: ['flap_up', 'flap_mid', 'flap_down'][Math.floor(k * 15) % 3], dx: 8 + Math.sin(k * 2.6) * 16,
        dy: Math.sin(Math.min(1, k / 1.75) * Math.PI) * 80 + Math.sin(k * 22) * 5, rot: -0.1 + Math.sin(k * 6) * 0.07 };
    }
    if (c < 3.45) { const k = (c - 3.0) / 0.45; return { pose: 'panic', dx: 22, dy: 6 * (1 - k), rot: 0.28 }; }
    const k = (c - 3.45) / 0.75;
    return { pose: 'stand', dx: 22 * (1 - k), dy: Math.abs(Math.sin(k * Math.PI * 2)) * 8 * (1 - k), rot: Math.sin(k * 18) * 0.06 * (1 - k) };
  }
  function drawHomeDuck() {
    const p = homePose(D.t);
    const y = W.GROUND + W.footOf('stand') + p.dy;
    W.drawDuck(W.DUCKX + p.dx, y, p.pose, p.rot, SAVE.wear);
    if (p.pose.indexOf('flap') === 0 && Math.random() < 0.025) W.feathers(W.DUCKX + p.dx, y, 1);
  }

  // ================================================================ TRAINING: pick a mini game
  const train = {
    layout() {
      const P = page(train), list = lessons(), cols = D.tall ? 2 : Math.max(4, Math.ceil(list.length / 2));
      train.btns = grid(list, P.left + 50, P.right - 50, P.top + 232, P.bottom - (D.tall ? 308 : 172), cols, Math.ceil(list.length / cols), 1.5, drawLesson, (g) => {
        if (isOpen(g)) return SAVE.told[g.id] ? openTiers(g) : startRun(g.id);
        refuse(train.btns.find((b) => b.item === g), g.soon ? 'COMING SOON!' : g.need.text.replace('|', ' ') + ' FIRST');
      });
      // DOJOS and COACH (dojos.js), STATS, BACK: in a row on a wide screen, two rows of two on a phone (the cards make room)
      const row = [['DOJOS', 'dojo', 'green', 'dojos', 'dojo'], ['COACH', 'coach', 'green', 'coaches', 'coach'], ['STATS', 'star', 'blue', 'stats'],
        ['BACK', 'home', 'orange', 'home']];
      const two = D.tall, n = two ? 2 : 4, w = two ? Math.min(440, train.pw / 2 - 60) : Math.min(380, (train.pw - 100 - 3 * 24) / 4);
      const size = Math.min(40, fit('DOJOS', 40, w - 120));
      row.forEach((r, i) => {
        const col = i % n, y = P.bottom - 94 - (two && i < 2 ? 136 : 0);
        train.btns.push(Btn({ x: train.cx + (col - (n - 1) / 2) * (w + 24), y: y, w: w, h: 112, color: r[2], icon: r[1], label: r[0], size: size,
          news: r[4], draw: drawNews, on: () => setMode(r[3]) }));
      });
    },
    draw() {
      const D2 = D.dojos;
      drawPage(train, D2 ? D2.here().name : 'TRAINING', () => {
        const s = (D2 && D2.line()) || 'ROBO-DUCK IS LEVEL ' + ROBO + ' AT EVERYTHING';
        D.text(s, train.cx, train.cy - train.ph / 2 + 176, fit(s, 36, train.pw - 120), '#ffffff');
      });
    },
  };
  // a button with a red dot on its corner while there is something new behind it (a dojo to visit, a coach to meet)
  function drawNews(b) {
    drawBtn(Object.assign({}, b, { draw: null }));
    if (!b.news || !D.dojos || !D.dojos.news(b.news)) return;
    const x = b.x + (b.w * b.sc) / 2 - 14, y = b.y - (b.h * b.sc) / 2 + 10, k = 1 + 0.12 * Math.sin(D.t * 6);
    ctx.fillStyle = '#1a1420'; ctx.beginPath(); ctx.arc(x, y, 24 * k, 0, TAU); ctx.fill();
    ctx.fillStyle = '#e8404a'; ctx.beginPath(); ctx.arc(x, y, 18 * k, 0, TAU); ctx.fill();
    D.text('!', x, y + 1, 30 * k, '#ffffff');
  }
  function drawLesson(b) {
    const g = b.item, on = isOpen(g), c = cardBox(b, on ? 'card' : 'card_lock'), u = Math.min(c.w / 372, c.h / 558);
    D.spr('ic_' + g.icon, c.x, c.y + c.h * 0.24, 2.1 * u, 2.1 * u, 0, on ? 1 : 0.5);
    D.text(g.name, c.x, c.y + c.h * 0.5, fit(g.name, 62 * u, c.w - 60 * u), on ? '#ffffff' : '#d6d0e2');
    if (on) {
      bar(c.x, c.y + c.h * 0.67, c.w - 70 * u, 50 * u, toNext(g.id), 'LV ' + level(g.id));
      D.text('BEST ' + num(g.id + '_best'), c.x, c.y + c.h * 0.84, 40 * u, '#ffd640');
    } else (g.soon ? 'COMING|SOON' : g.need.text).split('|').forEach((l, i) => D.text(l, c.x, c.y + c.h * (0.69 + i * 0.12), fit(l, 38 * u, c.w - 50 * u), '#ffd640'));
  }

  // ================================================================ STATS: his levels next to Robo-Duck's, and the counters
  const stats = {
    layout() {
      const S = stats, P = page(S), n = lessons().length, end = P.bottom - 180;
      // phones: levels on top, counters below; wide screens: side by side
      const step = Math.min(112, (D.tall ? 520 : end - P.top - 290) / n);
      S.lv = { x0: P.left + 60, x1: D.tall ? P.right - 60 : S.cx - 30, y0: P.top + 296, step: step };
      S.rows = [['RUNS', 'runs'], ['BREAD FOUND', 'bread'], ['DAYS PLAYED', 'days'], ['DAILY GOALS', 'goals']];
      GAMES.forEach((g) => { for (const id in g.stats) S.rows.push([g.stats[id], id]); });
      const y0 = D.tall ? S.lv.y0 + n * step + 24 : P.top + 200;
      const per = S.rows.length > 16 ? Math.ceil(S.rows.length / 2) : S.rows.length;   // a long list goes in two columns
      S.ct = { x0: D.tall ? P.left + 60 : S.cx + 60, x1: P.right - 60, y0: y0, per: per, step: Math.min(D.tall ? 110 : 82, (end - y0) / per) };
      S.btns = [Btn({ x: S.cx, y: P.bottom - 94, w: 440, h: 112, color: 'orange', icon: 'check', label: 'OK', size: 42, on: () => setMode('train') })];
    },
    draw() {
      const L = stats.lv, C = stats.ct, bx = L.x0 + 92, w = L.x1 - bx;
      drawPage(stats, 'STATS', () => {
        D.text('ROBO-DUCK', L.x1 - 112, L.y0 - 118, 32, '#9fd8ff', 'right');
        D.text('LEVEL ' + ROBO, L.x1 - 112, L.y0 - 72, 32, '#9fd8ff', 'right');
        D.spr('robo', L.x1 - 44, L.y0 - 96, 0.5);
        lessons().forEach((g, i) => {                      // the bars race to Robo-Duck at the right end
          const y = L.y0 + (i + 0.5) * L.step, l = level(g.id);
          D.spr('ic_' + g.icon, L.x0 + 36, y, Math.min(1, L.step / 84), undefined, 0, g.soon ? 0.5 : 1);
          bar(bx + w / 2, y, w, L.step * 0.56, g.soon ? 0 : (l - 1 + toNext(g.id)) / (ROBO - 1),
            g.name + (g.soon ? ': SOON' : ' LV ' + l + (l >= ROBO ? ' - ROBO BEATEN!' : '')));
        });
        const size = Math.min(38, C.step * 0.58), cw = stats.rows.length > C.per ? (C.x1 - C.x0 - 60) / 2 : C.x1 - C.x0;
        // every name at one size: the size the longest one fits at, next to its number
        const lab = Math.min.apply(null, stats.rows.map((r) => fit(r[0], size, cw - D.textW(String(num(r[1])), size) - 40)));
        stats.rows.forEach((r, i) => {
          const k = Math.floor(i / C.per), x0 = C.x0 + k * (cw + 60), y = C.y0 + (i - k * C.per + 0.5) * C.step;
          D.text(num(r[1]), x0 + cw, y, size, '#ffd640', 'right');
          D.text(r[0], x0, y, lab, '#ffffff', 'left');
        });
      });
    },
  };

  // ================================================================ PLAY: what is the same in every mini game
  const play = {
    layout() {
      const s = D.tall ? 0.95 : 0.88;
      play.btns = [Btn({ x: 60 * s + 12, y: 58 * s + 12, w: 112, h: 104, sc: s, icon: 'pause', on: openPause })];
    },
    draw() {
      const k = Math.min(1, G.modeT / 0.3), y0 = (D.tall ? 132 : 82) - (1 - k) * 220;
      const half = D.text(R.score, D.W / 2, y0, D.tall ? 132 : 108, '#ffffff') / 2;
      D.text('BEST ' + Math.max(num(game.id + '_best'), R.score), D.W / 2, y0 + (D.tall ? 100 : 82), 34, '#ffd640');
      D.spr('bread', D.W - 58, 60, 0.72);
      D.text(SAVE.bread, D.W - 98, 62, 46, '#ffffff', 'right');
      play.btns.forEach(drawBtn);
      game.hud(y0, half);
    },
  };
  function setView(v) { if (W.view !== v || W.cam.x) W.layout(v); }
  // no id: the same game again. tier: the one picked (none: the last one). A lesson is always NORMAL.
  // skill: what the run has trained him; xp0: his level in the game when it began (and how far to the next, after the point)
  function startRun(id, tier) {
    const again = !!game && (!id || id === game.id);
    game = GAMES.find((g) => g.id === id) || game || GAMES[0];
    if (tier !== undefined) { SAVE.diff[game.id] = tier; save(); }
    const diff = SAVE.told[game.id] ? tierOf(game.id) : 0;
    for (const k in R) delete R[k];
    Object.assign(R, { score: 0, bread: 0, time: 0, banked: 0, gift: 0, news: [], continued: false, doubled: false, shut: GAMES.filter((g) => !isOpen(g)),
      diff: diff, skill: 0, xp0: level(game.id) + toNext(game.id) });
    setView(game.view || W.TOWER);
    G.mode = 'play'; G.overlay = null; G.modeT = 0;
    game.start();
    G.sessionRuns++;
    play.layout();
    AD.gameplayStart();
    AU.play('quack');
    coach.say = null;
    emit('run', { game: game.id, again: again });
    const T = TIERS[diff];
    if (!SAVE.told[game.id]) return;
    const hi = D.dojos && D.dojos.hello();                // a new coach says who he is, the first time he trains him
    if (hi) return say(hi, 'old_talk', 3.2);
    if (diff) say(T.name + ': x' + T.skill + ' SKILL!|' + pick(['SHOW ME, KID.', 'NO MERCY NOW.', 'MAKE IT COUNT!']), 'old_talk', 2);
    else say(pick(D.dojos ? D.dojos.coach().go : ['AGAIN! FROM THE TOP!', 'SHOW ME, KID.', 'THE TRIATHLON WON\'T WAIT!']), 'old_talk', 1.6);
  }
  // write the run into the stats. A continued run ends twice, so only what is new counts. Each point trains him the tier's
  // times, and half as much again in his coach's own game
  function bank() {
    const id = game.id, was = level(id), coachK = D.dojos ? D.dojos.bonus(id) : 0;
    const gain = Math.round((R.score - R.banked) * TIERS[R.diff || 0].skill * (1 + coachK));
    R.coachK = coachK;
    if (!R.continued) stat('runs', 1);
    stat(id + '_pts', gain);
    R.banked = R.score;
    R.skill += gain;
    R.gift = 0; R.news = [];                            // news: the ribbon on the game-over panel tells them in turn, the rarest first
    const best = R.score > num(id + '_best');
    if (best) { record(id + '_best', R.score); AD.happy(); }
    R.shut = R.shut.filter((g) => { if (isOpen(g)) R.news.push(g.name + ' UNLOCKED!'); return !isOpen(g); });
    D.ITEMS.filter((it) => it.need && !owned(it) && met(it.need)).forEach((it) => { SAVE.own.push(it.id); R.news.push('NEW: ' + it.name + '!'); });
    for (let l = was + 1; l <= level(id); l++) R.gift += 10 * l;
    TIERS.forEach((t) => { if (t.lv > was && t.lv <= level(id)) R.news.push(t.name + ' UNLOCKED!'); });
    if (R.gift) { SAVE.bread += R.gift; R.news.push('LEVEL UP!'); }
    if (best) R.news.push('NEW BEST!');
    const extra = Math.round((R.bread - (R.bonused || 0)) * D.perks.get('bread'));    // bread gear: a share on top of what the run found
    if (extra > 0) { SAVE.bread += extra; R.bread += extra; R.news.push('GEAR BONUS +' + extra); }
    R.bonused = R.bread;
    R.xp1 = level(id) + toNext(id);
    emit('bank', { game: id, how: R.phase === 'over' ? 'over' : 'quit', best: best, was: was, extra: extra, skill: gain });
    save();
  }
  function gameOver() {
    R.phase = 'over';
    bank();
    AD.gameplayStop();
    over.lv = Math.floor(R.xp0); over.flash = -9;       // the level the bar starts at, and no flash yet
    openOverlay('over');
  }

  // ================================================================ PANELS OVER THE GAME
  const over = {
    layout() {
      const o = over;
      o.pw = Math.min(D.W - 60, 760);
      const showC = !R.continued, showD = R.bread > 0 && !R.doubled, showN = !!R.opened;    // opened: the dojo a race win opened
      const rows = (showC ? 1 : 0) + (showD ? 1 : 0) + (showN ? 1 : 0) + 1;
      o.tip = D.overTip ? D.overTip(game) : '';
      o.ph = 630 + rows * 132 + (o.tip ? 60 : 0);
      // a wide screen draws it as laid out, or smaller where it would not fit (all three rows of buttons and a tip)
      o.cx = D.W / 2; o.cy = D.H / 2 + 16; o.u = D.tall ? uiScale(o.pw, o.ph) : Math.min(1, (D.H - 70) / o.ph);
      const bw = o.pw - 110, hw = (bw - 24) / 2;
      let y = o.cy - o.ph / 2 + 630 + (o.tip ? 60 : 0);
      o.btns = [];
      if (showC) { o.btns.push(Btn({ x: o.cx, y: y, w: bw, h: 116, color: 'green', icon: 'tv', label: 'CONTINUE', size: 44, on: doContinue })); y += 132; }
      if (showN) { o.btns.push(Btn({ x: o.cx, y: y, w: bw, h: 116, color: 'green', icon: 'dojo', label: 'TO ' + R.opened.name, size: fit('TO ' + R.opened.name, 44, bw - 140),
        on: () => leaveOver(() => D.dojos.travel(R.opened)) })); y += 132; }
      if (showD) { o.btns.push(Btn({ x: o.cx, y: y, w: bw, h: 116, color: 'green', icon: 'tv', label: 'x2 BREAD', size: 44, on: doDouble })); y += 132; }
      o.btns.push(Btn({ x: o.cx - hw / 2 - 12, y: y, w: hw, h: 116, color: 'orange', icon: 'retry', label: 'AGAIN', size: 38, on: () => leaveOver(startRun) }));
      o.btns.push(Btn({ x: o.cx + hw / 2 + 12, y: y, w: hw, h: 116, color: 'grey', icon: 'home', label: 'HOME', size: 38, on: () => leaveOver(toHome) }));
    },
    draw() {
      const o = over, top = o.cy - o.ph / 2, id = game.id;
      ctx.save();
      popIn(o.cx, o.cy, G.ovT, o.u);
      panel(o.cx, o.cy, o.pw, o.ph);
      D.text(game.over, o.cx, top + 98, 92, '#9fd8ff');
      D.text('SCORE', o.cx, top + 190, 38, '#ffffff');
      D.text(R.score, o.cx, top + 280, 104, '#ffd640');
      const q = o.pw * 0.22, bt = '+' + R.bread, bw = D.textW(bt, 46);
      D.text('BEST ' + num(id + '_best'), o.cx - q, top + 384, 40, '#ffffff');
      D.spr('bread', o.cx + q - bw / 2 - 12, top + 382, 0.62);
      D.text(bt, o.cx + q + 30, top + 384, 46, '#ffffff');
      trained(o, top + 462);
      if (o.tip) D.text(o.tip, o.cx, top + 604, fit(o.tip, 34, o.pw - 110), '#9fd8ff');
      o.btns.forEach(drawBtn);
      const k = clamp((G.ovT - 0.25) / 0.3, 0, 1);
      if (R.news.length && k > 0) {
        const s = 0.4 + 0.6 * eob(k), n = R.news[Math.floor(G.ovT / 1.8) % R.news.length];
        D.spr('ribbon', o.cx, top - 6, s, s, -0.04);
        D.text(n, o.cx, top - 8, fit(n, 38, 320) * s, '#ffffff');
      }
      ctx.restore();
    },
  };
  // what the run trained him: +N SKILL counting up (with the tier it was worth more on), and his level bar filling from where
  // the run began to where he is now. Each level he passes flashes the bar gold, with a ding
  function trained(o, y) {
    const T = TIERS[R.diff || 0], k = clamp((G.ovT - 0.3) / 1.2, 0, 1), e = 1 - Math.pow(1 - k, 3);
    const at = R.xp0 + (R.xp1 - R.xp0) * e, lv = Math.floor(at + 1e-9);
    if (lv > o.lv) { o.lv = lv; o.flash = D.t; AU.play('buy'); vibrate(20); }
    const big = '+' + Math.round(R.skill * e) + ' SKILL', tag = (R.diff ? '  ' + T.name + ' x' + T.skill : '') + (R.coachK ? '  COACH +' + Math.round(R.coachK * 100) + '%' : '');
    const f = Math.min(1, (o.pw - 110) / (D.textW(big, 56) + D.textW(tag, 34))), w = D.textW(big, 56 * f) + D.textW(tag, 34 * f);
    D.text(big, o.cx - w / 2, y, 56 * f, '#9cf27a', 'left');
    if (tag) D.text(tag, o.cx + w / 2, y + 4, 34 * f, '#9fd8ff', 'right');
    const up = D.t - o.flash < 0.5;                     // just passed a level: the bar full and gold for a moment
    bar(o.cx, y + 72, o.pw - 130, 46, up ? 1 : at - lv, up ? 'LEVEL UP! LV ' + lv : game.name + ' LV ' + lv + (R.gift && lv > Math.floor(R.xp0) ? '  +' + R.gift + ' BREAD' : ''),
      up ? '#ffc23a' : null);
  }
  function leaveOver(fn) {
    const go = () => { G.overlay = null; fn(); };
    // midgame ad at this natural break, but not on the first couple of runs
    const was = AD.lastMid;
    if (G.sessionRuns >= 2) AD.midgame((ok) => { if (AD.lastMid !== was) emit('ad', { kind: 'break', ok: ok }); go(); }); else go();
  }
  function doContinue() {
    AD.rewarded((ok) => {
      emit('ad', { kind: 'continue', ok: ok });
      if (!ok) return toast('NO AD RIGHT NOW - TRY AGAIN');
      R.continued = true;
      G.overlay = null;
      game.revive();
      AD.gameplayStart();
      AU.play('quack');
    });
  }
  function doDouble() {
    AD.rewarded((ok) => {
      emit('ad', { kind: 'double', ok: ok });
      if (!ok) return toast('NO AD RIGHT NOW - TRY AGAIN');
      SAVE.bread += R.bread; save();
      R.doubled = true;
      toast('+' + R.bread + ' BREAD!');
      AU.play('buy');
      over.layout();
    });
  }

  const pause = {
    layout() {
      const p = pause;
      p.pw = Math.min(D.W - 60, 640); p.ph = 540; p.cx = D.W / 2; p.cy = D.H / 2; p.u = uiScale(p.pw, p.ph);
      p.btns = [
        Btn({ x: p.cx, y: p.cy + 10, w: Math.min(440, p.pw - 100), h: 116, color: 'orange', icon: 'play', label: 'RESUME', size: 42, on: closePause }),
        Btn({ x: p.cx, y: p.cy + 150, w: Math.min(440, p.pw - 100), h: 116, color: 'grey', icon: 'home', label: 'HOME', size: 42,
          on: () => { bank(); toHome(); if (R.news.length) toast(R.news[0]); } }),
      ];
    },
    draw() {
      const p = pause;
      ctx.save(); popIn(p.cx, p.cy, G.ovT, p.u);
      panel(p.cx, p.cy, p.pw, p.ph);
      D.text('PAUSED', p.cx, p.cy - p.ph / 2 + 110, 84, '#ffd640');
      p.btns.forEach(drawBtn);
      ctx.restore();
    },
  };
  function openPause() {
    if (G.mode !== 'play' || G.overlay) return;
    game.pause();
    AD.gameplayStop();
    openOverlay('pause');
  }
  function closePause() { G.overlay = null; AD.gameplayStart(); }

  const howto = {
    i: 0,                                               // which game's page
    layout() {
      const h = howto, games = GAMES.filter(isOpen), many = games.length > 1;
      h.game = games[h.i % games.length];
      h.pw = Math.min(D.W - 50, 900); h.ph = Math.min(D.H - 60, 900); h.cx = D.W / 2; h.cy = D.H / 2; h.u = uiScale(h.pw, h.ph);
      const y = h.cy + h.ph / 2 - 100, bw = many ? (h.pw - 150) / 2 : 380;
      h.btns = [Btn({ x: many ? h.cx + bw / 2 + 12 : h.cx, y: y, w: bw, h: 112, color: 'orange', icon: 'check', label: 'GOT IT', size: 42, on: () => { G.overlay = null; h.i = 0; } })];
      if (many) h.btns.push(Btn({ x: h.cx - bw / 2 - 12, y: y, w: bw, h: 112, color: 'blue', icon: 'play', label: 'NEXT', size: 42, on: () => { h.i++; h.layout(); } }));
    },
    draw() {
      const h = howto, top = h.cy - h.ph / 2, left = h.cx - h.pw / 2, rows = h.game.how;
      ctx.save(); popIn(h.cx, h.cy, G.ovT, h.u);
      panel(h.cx, h.cy, h.pw, h.ph);
      D.text('HOW TO ' + h.game.name, h.cx, top + 92, fit('HOW TO ' + h.game.name, 70, h.pw - 90), '#ffd640');
      const size = Math.min(40, 36 * (h.pw - 230) / Math.max.apply(null, rows.map((r) => D.textW(r[1], 36))));
      const step = (h.ph - 330) / rows.length;
      rows.forEach((r, i) => {
        const y = top + 200 + i * step, ix = left + 90;
        if (r[0] === 'ring') { D.spr('ring_back', ix, y + 6, 0.42); D.spr('ring_front', ix, y + 6, 0.42); } else D.spr(r[0], ix, y + (r[3] || 0), r[2] || 0.8);   // r[3]: lower it, for a drawing that stands on its foot
        D.text(r[1], left + 160, y, size, '#ffffff', 'left');
      });
      h.btns.forEach(drawBtn);
      ctx.restore();
    },
  };

  // ================================================================ TIERS: how hard a game is to be, the harder tiers opening with his level
  // in it. Tapping an open one starts the run; the last one picked is orange (AGAIN plays it, and so does a key)
  const tiers = {
    game: null,
    layout() {
      const P = tiers;
      P.pw = Math.min(D.W - 50, 820); P.ph = 300 + (TIERS.length - 1) * 112 + 232; P.cx = D.W / 2; P.cy = D.H / 2;
      P.u = D.tall ? uiScale(P.pw, P.ph) : Math.min(1, (D.H - 50) / P.ph);
      const top = P.cy - P.ph / 2;
      P.btns = TIERS.map((t, i) => Btn({ x: P.cx, y: top + 300 + i * 112, w: P.pw - 110, h: 100, tier: i, draw: drawTier, on: () => pickTier(i) }));
      P.btns.push(Btn({ x: P.cx, y: top + P.ph - 96, w: Math.min(420, P.pw - 160), h: 112, color: 'grey', label: 'BACK', size: 42, on: () => { G.overlay = null; } }));
    },
    onKey() { pickTier(tierOf(tiers.game.id)); },
    draw() {
      const P = tiers, g = P.game, top = P.cy - P.ph / 2, sub = 'HARDER TIERS TRAIN YOU FASTER';
      ctx.save(); popIn(P.cx, P.cy, G.ovT, P.u);
      panel(P.cx, P.cy, P.pw, P.ph);
      D.text(g.name, P.cx, top + 86, 84, '#ffd640');
      bar(P.cx, top + 168, P.pw - 130, 46, toNext(g.id), 'LV ' + level(g.id));
      D.text(sub, P.cx, top + 228, fit(sub, 32, P.pw - 110), '#9fd8ff');
      P.btns.forEach(drawBtn);
      ctx.restore();
    },
  };
  function openTiers(g) { tiers.game = g; openOverlay('tiers'); }
  function pickTier(i) {
    const g = tiers.game, b = tiers.btns[i];
    if (i >= tiersOpen(g.id)) return refuse(b, 'REACH LV ' + TIERS[i].lv + ' IN ' + g.name);
    G.overlay = null;
    startRun(g.id, i);
  }
  // a tier's row: its name, a star for each step up, and what a point is worth on it (shut: the level it opens at)
  function drawTier(b) {
    const t = TIERS[b.tier], id = tiers.game.id, open = b.tier < tiersOpen(id), last = open && b.tier === tierOf(id);
    if (b.shake > 0) b.shake = Math.max(0, b.shake - G.dt);
    const x = b.x + (b.shake > 0 ? Math.sin(b.shake * 60) * 10 * (b.shake / 0.4) : 0), k = (b.h * b.sc) / 112;
    const cy = b.y - 6 * k + (open && b.state === 'pressed' ? 7 * k : 0), l = x - b.w / 2, r = x + b.w / 2;
    drawBtn(Object.assign({}, b, { x: x, draw: null, label: '', color: last ? 'orange' : open ? 'blue' : 'grey', state: open ? b.state : 'normal' }));
    const sx = l + 58 + Math.max.apply(null, TIERS.map((o) => D.textW(o.name, 40)));     // the stars line up after the longest name
    D.text(t.name, l + 36, cy, 40, open ? '#ffffff' : '#d6d0e2', 'left');
    for (let i = 0; i <= b.tier; i++) D.spr('ic_star', sx + i * 26, cy, 0.4, 0.4, 0, open ? 1 : 0.4);
    D.text(open ? 'x' + t.skill + ' SKILL' : 'LV ' + t.lv, r - 36, cy, 36, open ? '#ffd640' : '#9fd8ff', 'right');
  }

  // ================================================================ SHOP
  const shop = {
    tab: 'hat', page: 0,
    layout() {
      const S = shop, P = page(S), slot = D.SLOTS.find((s) => s.id === S.tab);
      let gx0, gx1, gy0, gy1, cols, rows, tabY, botY;
      if (!D.tall) {
        S.prevX = P.left + S.pw * 0.17; S.prevY = P.top + S.ph * 0.5; S.prevSc = 1.5;
        gx0 = P.left + S.pw * 0.33; gx1 = P.right - 50; gy0 = P.top + 248; gy1 = P.bottom - 160; cols = 4; rows = 2;
        tabY = P.top + 180; botY = P.bottom - 92;
      } else {
        S.prevX = S.cx; S.prevY = P.top + 322; S.prevSc = 1.2;
        gx0 = P.left + 34; gx1 = P.right - 34; gy0 = P.top + 560; gy1 = P.bottom - 170;
        cols = S.ph < 1500 ? 4 : 3; rows = cols === 4 ? 2 : 3;                                // 4: no room for three rows
        tabY = P.top + 480; botY = P.bottom - 94;
      }
      const list = (slot.none ? [{ slot: slot.id, id: 'none', name: slot.none, price: 0 }] : []).concat(D.ITEMS.filter((it) => it.slot === slot.id));
      const per = cols * rows, pages = Math.ceil(list.length / per), mid = (gx0 + gx1) / 2;
      S.page = (S.page + pages) % pages;
      S.btns = grid(list.slice(S.page * per, (S.page + 1) * per), gx0, gx1, gy0, gy1, cols, rows, 1.15, drawItem, pickItem);
      const n = D.SLOTS.length, tw = Math.min(300, (gx1 - gx0 + 12) / n - 12), ts = Math.min.apply(null, D.SLOTS.map((s) => fit(s.tab, 40, tw - 44)));
      D.SLOTS.forEach((s, i) => S.btns.push(Btn({ x: mid + (i - (n - 1) / 2) * (tw + 12), y: tabY, w: tw, h: 100, color: s === slot ? 'orange' : 'grey',
        label: s.tab, size: ts, on: () => { S.tab = s.id; S.page = 0; S.layout(); } })));
      // more than one page: arrows between the two big buttons
      const arrows = pages > 1 ? 224 : 0, bw = Math.min(440, (gx1 - gx0 - arrows) / 2 - 16), bx = arrows / 2 + bw / 2 + 14;
      S.btns.push(Btn({ x: mid - bx, y: botY, w: bw, h: 112, color: 'green', icon: 'tv', label: '+30 BREAD', size: fit('+30 BREAD', 38, bw - 120), on: freeBread }),
        Btn({ x: mid + bx, y: botY, w: bw, h: 112, color: 'orange', icon: 'home', label: 'BACK', size: 40, on: () => setMode('home') }));
      if (arrows) ['<', '>'].forEach((l, i) => S.btns.push(Btn({ x: mid + (i ? 56 : -56), y: botY, w: 104, h: 112, color: 'blue', label: l, size: 44, on: () => { S.page += i ? 1 : -1; S.layout(); } })));
    },
    draw() {
      const S = shop;
      drawPage(S, 'SHOP', () => {
        const right = S.cx + S.pw / 2, y = S.cy - S.ph / 2 + 86;
        D.spr('bread', right - 74, y, 0.78);
        D.text(SAVE.bread, right - 116, y + 2, 50, '#ffffff', 'right');
        const fy = S.prevY + W.footOf('stand') * S.prevSc;
        D.nine('card', S.prevX - 120 * S.prevSc, fy - 10 * S.prevSc, 240 * S.prevSc, 24 * S.prevSc, 0.4);
        W.drawDuckUI(S.prevX, S.prevY, D.t % 3 < 0.12 ? 'blink' : 'stand', S.prevSc, SAVE.wear);
        if (!D.tall) D.perks.worn().forEach((id, i) => {    // what his gear does, under him (phones: in the toast when it goes on)
          const t = D.PERKS[id].text;
          D.text(t, S.prevX, fy + 64 + i * 46, fit(t, 30, S.pw * 0.3 - 20), '#9fd8ff');
        });
      });
    },
  };
  function pickItem(it) {
    const card = shop.btns.find((b) => b.item && b.item.id === it.id);
    const pk = D.PERKS[it.id];
    if (!owned(it)) {
      const why = it.need ? 'need' : SAVE.bread < it.price ? 'bread' : '';
      if (why) emit('shop', { item: it.id, buy: false, ok: false, why: why, price: it.price || 0 });
      if (it.need) return refuse(card, 'REACH ' + it.need.n + ' ' + it.need.text + ' TO EARN IT');
      if (SAVE.bread < it.price) return refuse(card, 'NEED ' + (it.price - SAVE.bread) + ' MORE BREAD');
      SAVE.bread -= it.price; SAVE.own.push(it.id);
      AU.play('buy'); toast(pk ? it.name + ': ' + pk.text : 'NEW: ' + it.name + '!');
      W.sparkles(W.DUCKX, W.GROUND + 120, 10);
      emit('shop', { item: it.id, buy: true, ok: true, price: it.price });
    } else {
      AU.play('pop');
      if (pk && SAVE.wear[it.slot] !== it.id) toast(it.name + ': ' + pk.text);
      if (SAVE.wear[it.slot] !== it.id) emit('shop', { item: it.id, buy: false, ok: true, price: 0 });
    }
    SAVE.wear[it.slot] = it.id;
    save();
  }
  function freeBread() {
    AD.rewarded((ok) => {
      emit('ad', { kind: 'bread', ok: ok });
      if (!ok) return toast('NO AD RIGHT NOW - TRY AGAIN');
      SAVE.bread += 30; save(); AU.play('buy'); toast('+30 BREAD!');
    });
  }
  function drawItem(b) {
    const it = b.item, has = owned(it), on = SAVE.wear[it.slot] === it.id;
    const c = cardBox(b, on ? 'card_sel' : has ? 'card' : 'card_lock');
    const dsc = Math.min(c.w / 250, (c.h * 0.6) / 240), ts = Math.min(30, c.w / 8.5), py = c.y + c.h * 0.885;
    W.drawDuckUI(c.x + 4 * dsc, c.y + c.h * 0.44, 'stand', dsc, Object.assign({}, SAVE.wear, { [it.slot]: it.id }));   // how it would look on him now
    D.text(it.name, c.x, c.y + c.h * 0.72, fit(it.name, ts, c.w - 56), '#ffffff');
    if (on) D.text('ON', c.x, py, ts, '#4fae3a');
    else if (has) { if (it.id !== 'none') D.text('OWNED', c.x, py, ts * 0.9, '#6b6480'); }
    else if (it.need) {
      const s = num(it.need.stat) + '/' + it.need.n + ' ' + it.need.text;
      D.text(s, c.x, py, fit(s, ts, c.w - 56), '#9fd8ff');
    } else {
      const pw = D.textW(it.price, ts);
      D.spr('bread', c.x - pw / 2 - 6, py, 0.42);
      D.text(it.price, c.x + 16, py, ts, SAVE.bread >= it.price ? '#ffd640' : '#ff9a8a');
    }
    if (on) D.spr('ic_check', c.x + c.w / 2 - 30 * c.u, c.y + 30 * c.u, 0.6 * c.u);
    const pk = D.PERKS[it.id];                          // gear that helps: the game it helps in (or bread) in the other corner
    if (pk) D.spr(pk.icon, c.x - c.w / 2 + 34 * c.u, c.y + 34 * c.u, (pk.icon === 'bread' ? 0.4 : 0.5) * c.u);
  }

  // ================================================================ SETTINGS
  const sett = {
    layout() {
      const S = sett;
      S.pw = Math.min(D.W - 50, 880); S.ph = Math.min(D.H - 70, 1000); S.cx = D.W / 2; S.cy = D.H / 2; S.u = uiScale(S.pw, S.ph);
      const top = S.cy - S.ph / 2;
      const step = Math.min(124, (S.ph - 560) / 3);
      S.rows = [['SOUND', 'sound', 'sfx'], ['MUSIC', 'music', 'music'], ['VIBRATE', 'vibe', 'vib'], ['PLAY STATS', 'star', 'share']]
        .map((r, i) => ({ label: r[0], icon: r[1], key: r[2], y: top + 210 + i * step }));
      S.btns = S.rows.map((r) => Btn({ x: S.cx + S.pw / 2 - 160, y: r.y, w: 210, h: 104, size: 40, on: () => toggle(r.key) }));
      const bw = (Math.min(760, S.pw - 100) - 24) / 2, bs = Math.min(40, fit('HOW TO PLAY', 40, bw - 50));
      S.btns.push(Btn({ x: S.cx - bw / 2 - 12, y: top + S.ph - 240, w: bw, h: 112, color: 'blue', label: 'HOW TO PLAY', size: bs, on: () => openOverlay('howto') }));
      S.btns.push(Btn({ x: S.cx + bw / 2 + 12, y: top + S.ph - 240, w: bw, h: 112, color: 'blue', label: 'STORY', size: bs, on: () => playStory(() => setMode('home')) }));
      S.btns.push(Btn({ x: S.cx, y: top + S.ph - 104, w: Math.min(420, S.pw - 160), h: 112, color: 'orange', icon: 'home', label: 'BACK', size: 42, on: () => setMode('home') }));
    },
    draw() {
      const S = sett;
      dim(0.35);
      ctx.save(); popIn(S.cx, S.cy, G.modeT, S.u);
      panel(S.cx, S.cy, S.pw, S.ph);
      D.text('SETTINGS', S.cx, S.cy - S.ph / 2 + 96, 80, '#ffd640');
      const left = S.cx - S.pw / 2;
      S.rows.forEach((r, i) => {
        D.spr('ic_' + r.icon, left + 96, r.y, 0.95);
        D.text(r.label, left + 156, r.y, fit(r.label, 50, S.pw - 450), '#ffffff', 'left');
        if (r.key === 'share') D.text('NO NAMES. HELPS MAKE THE GAME BETTER', S.cx, r.y + 78, fit('NO NAMES. HELPS MAKE THE GAME BETTER', 28, S.pw - 120), '#d6d0e2');
        const b = S.btns[i];
        b.color = SAVE[r.key] ? 'green' : 'grey';
        b.label = SAVE[r.key] ? 'ON' : 'OFF';
      });
      S.btns.forEach(drawBtn);
      ctx.restore();
    },
  };
  function toggle(key) {
    SAVE[key] = !SAVE[key];
    AU.sfxOn = SAVE.sfx; AU.musicOn = SAVE.music; AU.apply();
    save();
    if (key === 'vib') vibrate(40);
    emit('setting', { key: key, on: SAVE[key] });
  }

  // ================================================================ modes, input, loop
  // a page has layout() (runs again when the window changes), draw() and btns; u: how much bigger it is drawn than laid out
  const PAGES = { home: home, train: train, stats: stats, play: play, shop: shop, settings: sett };
  const OVERLAYS = { over: over, pause: pause, howto: howto, tiers: tiers };
  function setMode(m) {
    G.mode = m; G.modeT = 0; G.overlay = null;
    setView(W.TOWER);
    home.btns.forEach((b) => { b.wob = 0; b.state = 'normal'; });
    PAGES[m].layout();
    emit('mode', m);
  }
  function openOverlay(name) { G.overlay = name; G.ovT = 0; OVERLAYS[name].layout(); emit('overlay', name); }
  function toHome() { AD.gameplayStop(); setMode('home'); }
  // the intro comic (src/story.js): plays before the first run, and again from Settings
  function playStory(then) {
    emit('story', { first: !SAVE.intro });
    G.mode = 'story'; G.modeT = 0; G.overlay = null;
    D.story.start(() => { SAVE.intro = true; save(); then(); });
  }
  function click(b) {
    if (b.egg) {
      b.wob = 0.5;
      AU.play('crack'); vibrate(15);
      G.lock = 0.36;
      after(0.36, b.on);
    } else b.on();
  }
  // the game hears where it was pressed and by which finger (p: x, y, id), or which key (p: key)
  D.input = function (type, x, y, id) {
    if (!G.started) return;
    if (AD.busy || G.lock > 0) {
      if ((type === 'up' || type === 'cancel') && G.pressed) { G.pressed.state = 'normal'; G.pressed = null; }
      return;
    }
    if (G.mode === 'story') return type === 'down2' || type === 'up2' ? undefined : D.story.input(type, x, y);
    const ui = G.overlay ? OVERLAYS[G.overlay] : PAGES[G.mode], btns = ui.btns, playing = G.mode === 'play' && !G.overlay;
    const p = { x: x, y: y, id: id };
    if (type === 'down2' || type === 'up2') {               // a second finger: only a game that takes two at once hears it
      if (playing && game.multi) (type === 'down2' ? game.down : game.up)(p);
      return;
    }
    if (ui.u && typeof x === 'number') { x = ui.cx + (x - ui.cx) / ui.u; y = ui.cy + (y - ui.cy) / ui.u; }
    if (type === 'down') {
      for (let i = btns.length - 1; i >= 0; i--) {
        if (hit(btns[i], x, y)) { G.pressed = btns[i]; btns[i].state = 'pressed'; AU.play('pop'); return; }
      }
      if (playing) game.down(p);
    } else if (type === 'move') {
      for (const b of btns) {
        if (b === G.pressed) b.state = hit(b, x, y) ? 'pressed' : 'normal';
        else if (D.ptr.mouse && !D.ptr.down) b.state = hit(b, x, y) ? 'hover' : 'normal';
      }
    } else if (type === 'up' || type === 'cancel') {
      const b = G.pressed;
      G.pressed = null;
      if (b) {
        const inside = type === 'up' && hit(b, x, y);
        b.state = inside && D.ptr.mouse ? 'hover' : 'normal';
        if (inside) click(b);
        return;
      }
      if (playing) game.up(p);
    } else if (type === 'keydown') {
      if (playing) game.down({ key: x || '' });
      else if (G.mode === 'home' && !G.overlay) click(home.btns[0]);
      else if (G.mode === 'train' && !G.overlay) startRun();
      else if (G.overlay === 'over') click(over.btns[over.btns.length - 2]);
      else if (G.overlay === 'pause') closePause();
      else if (G.overlay && OVERLAYS[G.overlay].onKey) OVERLAYS[G.overlay].onKey();
    } else if (type === 'keyup') {
      if (playing) game.up({ key: x || '' });
    } else if (type === 'escape') {
      if (G.mode === 'play') { if (G.overlay === 'pause') closePause(); else if (!G.overlay) openPause(); }
      else if (G.overlay) G.overlay = null;
      else if (G.mode !== 'home') setMode({ stats: 1, dojos: 1, coaches: 1 }[G.mode] ? 'train' : 'home');
    }
  };

  function drawToast() {
    if (!G.toast) return;
    const t = G.toast.t, a = t < 0.15 ? t / 0.15 : t > 1.9 ? Math.max(0, (2.2 - t) / 0.3) : 1;
    const size = fit(G.toast.text, 40, D.W - 150), w = D.textW(G.toast.text, size) + 90, h = 104, y = D.tall ? 330 : 200;
    ctx.globalAlpha = a;
    D.nine('panel', D.W / 2 - w / 2, y - h / 2, w, h, 0.62);
    ctx.globalAlpha = 1;
    D.text(G.toast.text, D.W / 2, y, size, '#ffffff', 'center', a);
  }
  // placeholder shown outside CrazyGames so the ad moments can be seen (real ads come from the SDK)
  function drawDemoAd() {
    const d = AD.demo, cx = D.W / 2, cy = D.H / 2;
    ctx.fillStyle = '#16121e';
    ctx.fillRect(0, 0, D.W, D.H);
    const pw = Math.min(D.W - 60, 860);
    panel(cx, cy, pw, 560);
    D.spr('ic_tv', cx, cy - 170, 1.6);
    D.text(d.type === 'rewarded' ? 'REWARD AD' : 'AD BREAK', cx, cy - 50, 76, '#ffd640');
    D.text('DEMO AD SPOT', cx, cy + 40, pw < 700 ? 30 : 36, '#ffffff');
    D.text('REAL ADS PLAY ON CRAZYGAMES', cx, cy + 96, pw < 700 ? 26 : 32, '#ffffff');
    D.text(Math.max(1, Math.ceil(d.dur - d.t)), cx, cy + 190, 90, '#9fd8ff');
  }

  function update(dt) {
    G.dt = dt;
    D.t += dt;
    W.update(dt);
    for (let i = G.timers.length - 1; i >= 0; i--) {
      const tm = G.timers[i];
      tm.t -= dt;
      if (tm.t <= 0) { G.timers.splice(i, 1); tm.fn(); }
    }
    if (G.lock > 0) G.lock -= dt;
    G.ovT += dt; G.modeT += dt;
    if (G.toast) { G.toast.t += dt; if (G.toast.t > 2.2) G.toast = null; }
    if (coach.sayT > 0 && (coach.sayT -= dt) <= 0) coach.say = null;
    if (AD.demo) {
      AD.demo.t += dt;
      if (AD.demo.t >= AD.demo.dur) { const f = AD.demo.finish; AD.demo = null; f(true); }
      return;
    }
    if (AD.busy) return;
    if (G.mode === 'story') D.story.update(dt);
    if (G.mode === 'play') {
      if (!G.overlay) { R.time += dt; game.update(dt); }
      else if (G.overlay === 'over') game.idle(dt);
    }
  }
  function draw() {
    ctx.setTransform(D.S, 0, 0, D.S, 0, 0);
    ctx.imageSmoothingEnabled = false;
    if (G.mode === 'story') return D.story.draw();
    W.drawBack(D.t, G.mode === 'play' && game.scene);
    drawCoach();
    if (G.mode === 'play') { drawSay(); game.world(); } else drawHomeDuck();     // the bubble never hides the duck
    W.drawFx();
    PAGES[G.mode].draw();
    if (G.overlay) { dim(0.5); OVERLAYS[G.overlay].draw(); }
    drawToast();
    if (AD.demo) drawDemoAd();
  }
  let last = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    let dt = last ? (now - last) / 1000 : 0.016;
    last = now;
    if (dt > 0.05) dt = 0.05;
    dt *= D.timeScale || 1;                            // the dev add-on's slow motion
    if (dt <= 0) return;
    update(dt);
    draw();
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      openPause();
      if (AU.ctx) AU.ctx.suspend().catch(() => {});
    } else if (AU.ctx) AU.ctx.resume().catch(() => {});
  });

  // what a mini game gets to work with
  // tier(): the run's tier, 0 (NORMAL) to 4; in the lessons' legs of a race the dojo's (the race has tiers of its own).
  // extras(): whether the lessons bring what they have further on (boxes, gulls, fish ...): always, but in a race only in the
  // dojos after the old one
  D.kit = { R: R, SAVE: SAVE, TAU: TAU, clamp: clamp, lerp: lerp, rand: rand, pick: pick, addBread: addBread, stat: stat, record: record,
    say: say, learned: learned, hint: hint, vibrate: vibrate, gameOver: gameOver, tier: () => (R.race ? R.legTier || 0 : R.diff || 0),
    extras: () => !R.race || !!R.extras };
  // what the daily goals and play stats build on
  D.shell = { G: G, R: R, SAVE: SAVE, PAGES: PAGES, OVERLAYS: OVERLAYS, Btn: Btn, drawBtn: drawBtn, panel: panel, popIn: popIn, uiScale: uiScale,
    fit: fit, bar: bar, cardBox: cardBox, toast: toast, after: after, save: save, num: num, stat: stat, level: level, toNext: toNext,
    isOpen: isOpen, lessons: lessons, owned: owned, openOverlay: openOverlay, setMode: setMode, game: () => game, ROBO: ROBO,
    TIERS: TIERS, tierOf: tierOf, tiersOpen: tiersOpen, page: page, drawPage: drawPage, grid: grid, refuse: refuse, hint: hint };

  // ---------------------------------------------------------------- boot
  D.onResize = function () {
    W.layout();
    if (PAGES[G.mode]) PAGES[G.mode].layout();
    if (G.overlay) OVERLAYS[G.overlay].layout();
  };
  window.addEventListener('resize', D.resize);
  window.addEventListener('orientationchange', () => setTimeout(D.resize, 250));
  D.resize();
  AD.onState = (on) => { if (on) AU.chargeStop(); };
  const fill = document.getElementById('lfill');
  const assets = new Promise((res) => D.load((p) => { if (fill) fill.style.width = Math.round(p * 100) + '%'; }, res));
  const sdk = AD.init();
  // the mini games and the story join after this file
  const scripts = new Promise((res) => (document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', res) : res()));
  sdk.then(() => { if (!G.started) AD.loadingStart(); });
  Promise.all([assets, sdk, scripts]).then(() => {
    AD.loadingStop();
    loadSave();
    G.started = true;
    emit('boot');
    setMode('home');
    const ld = document.getElementById('loader');
    if (ld) { ld.classList.add('done'); setTimeout(() => ld.remove(), 450); }
    requestAnimationFrame(frame);
  });
  // test hook for automated checks (harmless in production)
  D.debug = { G: G, R: R, SAVE: SAVE, pages: PAGES, overlays: OVERLAYS, startRun: startRun, setMode: setMode, openOverlay: openOverlay,
    gameOver: gameOver, loadSave: loadSave, playStory: playStory, coach: coach,
    // advance the game by `sec` seconds at a fixed 60 fps, then draw (works even when the tab is throttled)
    step(sec) { const n = Math.max(1, Math.round(sec * 60)); for (let i = 0; i < n; i++) update(1 / 60); draw(); } };
})();

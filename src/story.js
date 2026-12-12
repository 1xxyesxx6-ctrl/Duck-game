/* Duck Dunk Diving - the intro comic. A duck loses his rich kid to Robo-Duck, falls down a sewer, and an old
   duck takes him in at his beat-up dojo, where the diving game starts. Each panel is drawn in a 1000x1000
   square from the game's own sprites. A tap finishes the caption, the next tap turns the page; SKIP leaves. */
(function () {
  'use strict';
  const D = window.DDD, ctx = D.ctx, AU = D.audio, M = window.DDD_ASSETS.meta;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const ease = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const rgb = (c) => 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')';
  const calm = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const INK = '#1a1420', PAGE = '#2a2140', CPS = 38;          // caption typing speed, characters per second

  // ---------------------------------------------------------------- panel-space helpers
  const spr = (n, x, y, s, rot, a) => D.spr(n, x, y, s, Math.abs(s), rot || 0, a);   // s < 0 faces left
  function duck(pose, x, y, s, rot) {                         // duck sprites are anchored mid-body: feet on y
    spr(pose.indexOf('old') === 0 ? pose : 'duck_yellow_' + pose, x, y - M.duck.foot[pose] * Math.abs(s), s, rot);
  }
  const robo = (x, y, s) => spr('robo', x, y - M.robo.foot * Math.abs(s), s);
  const pop = (t, t0) => (t < t0 ? 0 : calm || t > t0 + 0.35 ? 1 : 0.2 + 0.8 * D.world.easeOutBack((t - t0) / 0.35));
  const bob = (t, f, a) => (calm ? 0 : Math.sin(t * f) * a);
  const bg = (name) => ctx.drawImage(D.IM['st_' + name], 0, 0, 1000, 1000);
  const RND = [];
  for (let i = 0, s = 7; i < 240; i++) { s = (s * 16807) % 2147483647; RND.push(s / 2147483647); }

  function hearts(t, x, y, n) {
    for (let i = 0; i < n; i++) {
      const u = (t * 0.45 + i / n) % 1, k = 0.7 + 0.5 * u;
      D.spr('heart', x + Math.sin(u * 7 + i * 2) * 36 + (i - (n - 1) / 2) * 40, y - u * 300, k, k, 0, 1 - u * u);
    }
  }
  function burst(x, y, t) {                                   // comic reveal: flat wedges turning slowly round (x, y)
    ctx.fillStyle = '#4b3b8f'; ctx.fillRect(0, 0, 1000, 1000);
    ctx.fillStyle = '#6653b0';
    for (let i = 0, a = calm ? 0 : t * 0.25; i < 12; i++, a += TAU / 12) {
      ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, 1100, a, a + TAU / 24); ctx.fill();
    }
  }
  function thought(x, y, k) {                                 // thought bubble, small puffs trailing down to the right
    for (const [o, c] of [[7, INK], [0, '#fff8ec']]) {
      ctx.fillStyle = c; ctx.beginPath();
      for (const [dx, dy, r] of [[-120, 10, 90], [-60, -60, 90], [50, -70, 95], [130, 0, 90], [60, 60, 90], [-50, 65, 85],
        [204, 138, 25], [246, 178, 14]]) {
        ctx.moveTo(x + dx * k + r * k + o, y + dy * k); ctx.arc(x + dx * k, y + dy * k, r * k + o, 0, TAU);
      }
      ctx.fill();
    }
  }
  function rain(t) {
    const v = calm ? 0.2 : 1;
    ctx.strokeStyle = 'rgba(176,186,236,0.75)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < 70; i++) {
      const x = ((RND[i] * 1100 - t * 160 * v) % 1100 + 1100) % 1100 - 40, y = (RND[i + 70] * 1040 + t * 1500 * v) % 1040 - 40;
      ctx.moveTo(x, y); ctx.lineTo(x - 10, y + 34);
    }
    ctx.stroke();
  }
  const CONF = ['#ffffff', '#5aaaf0', '#f05a50', '#ffbe3c'];   // the triathlon poster's colours
  function confetti(t) {
    for (let i = 0; i < 40; i++) {
      const y = (RND[i + 140] * 1100 + t * (150 + RND[i] * 140)) % 1100 - 60;
      ctx.save();
      ctx.translate(RND[i + 100] * 1000 + bob(t + i, 2, 20), y); ctx.rotate(calm ? i : t * (2 + RND[i] * 3) + i);
      ctx.fillStyle = INK; ctx.fillRect(-12, -8, 24, 16);
      ctx.fillStyle = CONF[i % 4]; ctx.fillRect(-8, -4, 16, 8);
      ctx.restore();
    }
  }
  // the poor side of town at dawn: the game's own sky, skyline, brick wall and dojo through a small camera
  // (world x -1100..-340, y -40..720), so the comic ends exactly where the game begins
  const TK = 1000 / 760, TY = (y) => (720 - y) * TK, DECK = TY(40);
  function town(t, dojo) {
    const sm = M.sky, ci = M.city, wm = M.wall, cm = M.cliff;
    ctx.fillStyle = rgb(sm.top); ctx.fillRect(0, 0, 1000, 1000);
    ctx.drawImage(D.IM.sky, 0, TY(sm.y0 + sm.h * sm.scale), sm.w * sm.scale * TK, sm.h * sm.scale * TK);
    ctx.fillStyle = rgb(sm.bottom); ctx.fillRect(0, TY(sm.y0), 1000, 1000);
    D.spr('rays', 760, TY(470), 0.75, 0.75, t * 0.05); D.spr('sun', 760, TY(470), 0.75);
    ctx.drawImage(D.IM.city, -260 * TK, TY(ci.y0 + ci.h * ci.scale), ci.w * ci.scale * TK, ci.h * ci.scale * TK);
    const ww = wm.w * wm.scale;                                                    // the wall repeats; its DUCK TRI poster sits on the left
    for (const x of [106 - ww, 106]) ctx.drawImage(D.IM.wall, x * TK, TY(wm.h * wm.scale), ww * TK, wm.h * wm.scale * TK);
    if (dojo) { ctx.drawImage(D.IM.cliff, 0, TY(cm.y0), cm.w * TK, cm.h * TK); return; }
    ctx.fillStyle = '#c4bcc6'; ctx.fillRect(0, 892, 1000, 108);                    // cracked sidewalk
    ctx.fillStyle = INK; ctx.fillRect(0, 886, 1000, 8);
    ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(140, 894); ctx.lineTo(170, 930); ctx.lineTo(150, 960); ctx.moveTo(420, 1000); ctx.lineTo(450, 950); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(780, 950, 190, 30, 0, 0, TAU);                    // murky puddle
    ctx.fillStyle = '#6c9c98'; ctx.fill(); ctx.lineWidth = 6; ctx.stroke();
  }
  function bubble(text, ax, ay, t, lean) {                    // speech bubble, tail on (ax, ay); t = time shown
    if (t < 0) return;
    const lines = text.split('|'), size = 44, lh = 64;
    const w = Math.max.apply(null, lines.map((l) => D.textW(l, size))) + 70, h = lines.length * lh + 44;
    const x = clamp(ax - w * (lean || 0.3), 24, 976 - w), y = ay - h - 56, tx = clamp(ax, x + 60, x + w - 60);
    const s = calm ? 1 : 0.4 + 0.6 * D.world.easeOutBack(clamp(t / 0.25, 0, 1));
    ctx.save();
    ctx.translate(ax, ay); ctx.scale(s, s); ctx.translate(-ax, -ay);
    ctx.beginPath(); ctx.moveTo(tx - 28, y + h - 14); ctx.lineTo(tx + 22, y + h - 14); ctx.lineTo(ax, ay); ctx.closePath();
    ctx.fillStyle = '#f0e6d0'; ctx.strokeStyle = INK; ctx.lineWidth = 7; ctx.lineJoin = 'round'; ctx.fill(); ctx.stroke();
    D.nine('card', x, y, w, h, 0.8);
    lines.forEach((l, i) => D.text(l, x + w / 2, y + 22 + lh * (i + 0.5), size, INK));
    ctx.restore();
  }

  // ---------------------------------------------------------------- the panels
  const KID = 935, FLOOR = 925;                               // mansion: where the kid and the duck stand
  const PANELS = [
    { text: 'THIS DUCK LOVED HIS KID.', sfx: [[0.3, 'quack']],
      draw(t) {
        bg('mansion');
        spr('kid_happy', 650, KID, 1.05);
        duck('happy', 370, FLOOR - Math.abs(bob(t, 4.2, 46)), 1.3);
        hearts(t, 510, 600, 5);
      } },
    { text: 'THE KID WAS RICH, SMART AND CARING. HE CHERISHED HIS DUCK.',
      draw(t) {
        bg('mansion');
        spr('kid_feed', 680, KID, 1.05);
        duck('snug', 430, FLOOR - Math.abs(bob(t, 3, 10)), 1.3);
        D.spr('sparkle', 556, 690, 1.2 + bob(t, 6, 0.3), 1.2 + bob(t, 6, 0.3), t * 2);
      } },
    { text: 'THEN ONE DAY, A GIFT ARRIVED...', sfx: [[1.6, 'pop'], [1.62, 'whoosh']],
      draw(t) {
        bg('mansion');
        const o = t - 1.6, top = KID - 150 * 1.15;           // the lid blows off at 1.6 s
        const wig = !calm && t > 0.5 && o < 0 ? Math.sin(t * 38) * 0.06 : 0;
        ctx.save(); ctx.translate(520, KID); ctx.rotate(wig);
        spr('gift_base', 0, 0, 1.15);
        if (o < 0) spr('gift_lid', 0, top - KID, 1.15);
        ctx.restore();
        if (o > 0) {
          robo(520, top - 150 * ease(o / 0.5) + bob(t, 2.4, 10), 1.15 * pop(t, 1.6));
          spr('gift_lid', 520 - 520 * o, top - 900 * o + 1300 * o * o, 1.15, -o * 6);
          for (let i = 0; i < 3; i++) D.spr('poof', 430 + i * 90, top - (i % 2) * 40, 1 + o * 3, 1 + o * 3, 0, 1 - o / 0.45);
        }
        spr(o > 0 ? 'kid_wow' : 'kid_happy', 845, KID, 1.0);
        duck(o > 0 ? 'panic' : 'stand', 200, FLOOR, 1.25);
      } },
    { text: 'ROBO-DUCK! IT COULD FLY, SWIM, BIKE AND WRESTLE BETTER THAN ANY DUCK.',
      sfx: [[0.5, 'pop'], [0.9, 'pop'], [1.3, 'pop'], [1.7, 'pop']],
      draw(t) {
        burst(500, 600, t);
        robo(500, 650 + bob(t, 2.4, 14), 1.3);
        [['fly', 190, 220], ['swim', 810, 220], ['bike', 190, 700], ['wrestle', 810, 700]].forEach((e, i) => {
          const k = pop(t, 0.5 + i * 0.4);
          if (!k) return;
          ctx.save(); ctx.translate(e[1], e[2]); ctx.scale(k, k);
          D.nine('card', -125, -100, 250, 200, 0.8);
          D.spr('ic_' + e[0], 0, -22, 1.8);
          D.text(e[0].toUpperCase(), 0, 58, 30, INK);
          ctx.restore();
        });
        duck('sad', 110, 985, 0.9);
      } },
    { text: 'THE KID KNEW ROBO-DUCK COULD WIN THE DUCK TRIATHLON.', sfx: [[0.4, 'buy']],
      draw(t) {
        bg('mansion');
        spr('podium', 470, KID, 1.1);
        robo(470, KID - 150 * 1.1, 1.1);
        spr('kid_happy', 830, KID, 1.0);
        const k = pop(t, 0.4);                               // the kid daydreams about the trophy
        if (k) { thought(530, 335, k); spr('trophy', 530, 418 + bob(t, 3, 5), k); }
        duck('sad', 180, FLOOR, 1.15);
        confetti(t);
      } },
    { text: 'SO THE DUCK WAS CAST ASIDE.', sfx: [[0.35, 'fail']],
      draw(t) {
        bg('mansion');
        robo(168, 826, 1);                                    // Robo-Duck gets his royal bed
        spr('kid_cold', 440, KID, 1.05);
        duck('sad', 730 + Math.min(t, 5) * 14, FLOOR - (t < 5 ? Math.abs(bob(t, 6, 7)) : 0), 1.25);   // he shuffles out
      } },
    { text: 'OUT IN THE RAIN, HE SLIPPED... AND FELL DOWN A SEWER!', sfx: [[1.7, 'whoosh'], [2.15, 'splash']],
      draw(t) {
        bg('night');
        const dr = M.story.drain, f = t - 1.7;              // he reaches the open drain at 1.7 s
        ctx.save();                                          // below the road he only shows inside the hole
        ctx.beginPath(); ctx.rect(0, 0, 1000, dr[1]); ctx.ellipse(dr[0], dr[1], dr[2] - 6, dr[3] - 4, 0, 0, TAU); ctx.clip();
        if (f < 0) duck('sad', 170 + t * 250, 902 - Math.abs(bob(t, 7, 8)), 1.05);
        else duck('panic', 595 + f * 120, 902 + f * f * 1400, 1.05, calm ? 0 : f * 7);
        ctx.restore();
        if (f > 0.45) D.text('SPLOOSH!', 660, 760 - (t - 2.15) * 30, 84 * pop(t, 2.15), '#9fd8ff');
        rain(t);
      } },
    { text: 'HE WASHED UP ON THE POOR SIDE OF TOWN.', sfx: [[0.5, 'whoosh'], [1.15, 'splash']],
      draw(t) {
        town(t, false);
        spr('pipe', 640, 690, 1.2);
        const f = (t - 0.5) / 0.65;                         // out of the pipe at 0.5 s, into the puddle at 1.15 s
        if (f > 0 && f < 1) duck('panic', 640 + 170 * f, 720 - 240 * f + 470 * f * f, TK, calm ? 0 : f * 9);
        if (f >= 1) {
          duck('wet', 800, 952, TK);
          const s = Math.floor((t - 1.15) / 0.11);
          if (s < 4) spr('splash' + s, 800, 954, 0.9);
        }
      } },
    { text: 'THERE, AN OLD DUCK FOUND HIM. HE HAD SEEN IT ALL.',
      draw(t) {
        town(t, false);
        spr('pipe', 640, 690, 1.2);
        duck('sad', 810, 952, -TK);
        const w = Math.min(1, t / 1.6), x = -120 + 520 * w;
        duck('old_stand', x, 952 - (w < 1 ? Math.abs(bob(t, 6, 6)) : 0), TK);
        bubble('YOU OK, KID?', x + 60, 720, t - 1.9);
      } },
    { text: 'THE OLD DUCK TOOK HIM UNDER HIS WING, IN HIS BEAT-UP OLD DOJO.',
      draw(t) {
        town(t, true);
        const hop = Math.abs(bob(t, 4.2, 30)), k = 1 + bob(t, 6, 0.25);
        duck('old_proud', 470, DECK, TK);                     // standing in front of the bins, facing his pupil
        duck('pupil', 845, DECK - hop, -TK);                  // who hops for joy: his first white belt
        D.spr('sparkle', 790, 812 - hop, k, k, t * 2);
      } },
    { text: 'THIS IS WHERE IT ALL STARTS.', sfx: [[0.6, 'quack']],
      draw(t) {
        town(t, true);
        duck('old_go', 470, DECK, TK);
        duck('pupil_crouch', 810, DECK, TK);
        bubble('TRAIN HARD,|KID! WE\'RE|WINNING THAT|TRIATHLON!', 530, 650, t - 0.6, 0.9);   // keeps the DOJO sign in view
      } },
  ];

  // ---------------------------------------------------------------- player
  const S = (D.story = { on: false, i: 0, t: 0, shown: 0, done: null, L: null, cap: null, press: null, panels: PANELS });
  S.start = function (done) { Object.assign(S, { on: true, i: 0, t: 0, shown: 0, done: done, press: null }); layout(); };
  function finish() {
    if (!S.on) return;
    S.on = false;
    const f = S.done;
    S.done = null;
    if (f) f();
  }
  function next() {
    if (S.cap && S.shown < S.cap.len) { S.shown = S.cap.len; return; }   // the first tap finishes the caption
    if (S.i + 1 >= PANELS.length) return finish();
    S.i++; S.t = 0; S.shown = 0;
    if (S.L) caption();
    AU.play('flap');
  }
  // phone: panel on top, caption under it; wide screens: panel left, caption right
  function layout() {
    const L = (S.L = { W: D.W, H: D.H });
    if (D.tall) {
      L.p = Math.min(D.W - 60, D.H * 0.52); L.size = 52; L.cw = 1020;
      L.px = (D.W - L.p) / 2; L.py = Math.max(150, (D.H - L.p - 420) / 2 + 40);
      L.cx = (D.W - L.cw) / 2; L.cy = L.py + L.p + 44;
    } else {
      const gap = 56;
      L.p = Math.min(D.H - 150, D.W * 0.46); L.cw = Math.min(900, D.W - L.p - gap - 100);
      L.px = (D.W - L.p - gap - L.cw) / 2; L.py = (D.H - L.p) / 2 + 26;
      L.cx = L.px + L.p + gap; L.cy = null; L.size = clamp(L.cw / 18.5, 40, 48);
    }
    L.skip = D.ui.Btn({ x: D.W - 150, y: 86, w: 240, h: 100, color: 'grey', label: 'SKIP', icon: 'play', size: 38 });
    caption();
  }
  function caption() {                                        // word-wrap this panel's caption to the box
    const L = S.L, lines = [];
    let cur = '';
    for (const w of PANELS[S.i].text.split(' ')) {
      const t = cur ? cur + ' ' + w : w;
      if (cur && D.textW(t, L.size) > L.cw - 80) { lines.push(cur); cur = w; } else cur = t;
    }
    lines.push(cur);
    const lh = L.size * 1.55;
    S.cap = { lines: lines, lh: lh, h: lines.length * lh + 66, len: lines.join(' ').length };
  }
  S.update = function (dt) {
    if (!S.on) return;
    const t0 = S.t;
    S.t += dt;
    if (S.cap && S.t > 0.25) S.shown = calm ? S.cap.len : Math.min(S.cap.len, S.shown + dt * CPS);
    for (const e of PANELS[S.i].sfx || []) if (t0 < e[0] && S.t >= e[0]) AU.play(e[1]);
  };
  S.draw = function () {
    if (!S.L || S.L.W !== D.W || S.L.H !== D.H) layout();
    const L = S.L, C = S.cap, k = L.p / 1000;
    ctx.fillStyle = PAGE; ctx.fillRect(0, 0, D.W, D.H);
    ctx.fillStyle = '#120c1a'; ctx.fillRect(L.px + 16, L.py + 20, L.p, L.p);
    ctx.save();
    ctx.translate(L.px, L.py); ctx.scale(k, k);
    ctx.beginPath(); ctx.rect(0, 0, 1000, 1000); ctx.clip();
    PANELS[S.i].draw(S.t);
    ctx.restore();
    if (S.t < 0.25) { ctx.globalAlpha = 1 - S.t / 0.25; ctx.fillStyle = PAGE; ctx.fillRect(L.px, L.py, L.p, L.p); ctx.globalAlpha = 1; }
    ctx.lineWidth = 10; ctx.strokeStyle = INK; ctx.strokeRect(L.px - 5, L.py - 5, L.p + 10, L.p + 10);
    // caption box, typed out
    const cy = L.cy === null ? L.py + (L.p - C.h) / 2 : L.cy;
    D.nine('card', L.cx, cy, L.cw, C.h, 1);
    let n = Math.floor(S.shown);
    C.lines.forEach((ln, i) => {
      if (n > 0) D.text(ln.slice(0, n), L.cx + 40, cy + 33 + C.lh * (i + 0.5), L.size, INK, 'left');
      n -= ln.length + 1;
    });
    if (S.shown >= C.len) D.spr('ic_hand', L.cx + L.cw - 50, cy + C.h - 6 + bob(S.t, 6, 8), 0.8);
    // page dots
    const N = PANELS.length, g = Math.min(44, L.cw / N), dy = cy + C.h + 52;
    for (let i = 0; i < N; i++) {
      ctx.beginPath(); ctx.arc(L.cx + L.cw / 2 + (i - (N - 1) / 2) * g, dy, i === S.i ? 13 : 9, 0, TAU);
      ctx.fillStyle = i === S.i ? '#ffd640' : i < S.i ? '#8a7aa6' : '#4a3d62'; ctx.fill();
      ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
    }
    D.ui.drawBtn(L.skip);
  };
  S.input = function (type, x, y) {
    const b = S.L && S.L.skip, on = b && D.ui.hit(b, x, y);
    if (type === 'down') {
      if (on) { b.state = 'pressed'; S.press = b; AU.play('pop'); } else S.press = 'page';
    } else if (type === 'move') {
      if (b && S.press === b) b.state = on ? 'pressed' : 'normal';
      else if (b && D.ptr.mouse && !D.ptr.down) b.state = on ? 'hover' : 'normal';
    } else if (type === 'up' || type === 'cancel') {
      const p = S.press;
      S.press = null;
      if (p === b && b) { b.state = 'normal'; if (type === 'up' && on) finish(); } else if (p === 'page' && type === 'up') next();
    } else if (type === 'keydown') next();
    else if (type === 'escape') finish();
  };
  // self-check: every panel has a short caption and a draw function
  console.assert(PANELS.every((p) => typeof p.text === 'string' && p.text.length < 90 && typeof p.draw === 'function'), 'story panels malformed');
})();

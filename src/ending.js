/* Duck Dunk Diving - the ending comic, after the first race won against Robo-Duck: the story's goal reached.
   It plays in the intro comic's player (src/story.js): for as long as it runs, its panels stand in for the intro's.
   Each panel is drawn in a 1000x1000 square from the game's own sprites, like the intro. */
(function () {
  'use strict';
  const D = window.DDD, ctx = D.ctx, M = window.DDD_ASSETS.meta;
  const TAU = Math.PI * 2, INK = '#1a1420';
  const calm = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const bob = (t, f, a) => (calm ? 0 : Math.sin(t * f) * a);
  const pop = (t, t0) => (t < t0 ? 0 : calm || t > t0 + 0.35 ? 1 : 0.2 + 0.8 * D.world.easeOutBack((t - t0) / 0.35));
  const rgb = (c) => 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')';
  const spr = (n, x, y, s, rot, a) => D.spr(n, x, y, s, Math.abs(s), rot || 0, a);     // s < 0 faces left
  // our duck, as the player dressed him; from the podium on, crowned with the laurel he won
  const look = (crown) => (crown ? Object.assign({}, D.kit.SAVE.wear, { hat: 'laurel' }) : D.kit.SAVE.wear);
  function hero(pose, x, y, s, crown) {                                              // feet on y; s < 0 faces left
    ctx.save(); ctx.translate(x, 0); if (s < 0) ctx.scale(-1, 1);
    D.world.drawDuckUI(0, y - M.duck.foot[pose] * Math.abs(s), pose, Math.abs(s), look(crown));
    ctx.restore();
  }
  function duck(pose, x, y, s) { spr(pose.indexOf('old') === 0 ? pose : 'duck_yellow_' + pose, x, y - M.duck.foot[pose] * Math.abs(s), s); }
  const RND = [];
  for (let i = 0, s = 11; i < 200; i++) { s = (s * 16807) % 2147483647; RND.push(s / 2147483647); }

  function burst(x, y, t, a, b) {             // comic reveal: wedges turning slowly round (x, y)
    ctx.fillStyle = a; ctx.fillRect(0, 0, 1000, 1000);
    ctx.fillStyle = b;
    for (let i = 0, w = calm ? 0 : t * 0.25; i < 12; i++, w += TAU / 12) {
      ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, 1100, w, w + TAU / 24); ctx.fill();
    }
  }
  const CONF = ['#ffffff', '#5aaaf0', '#f05a50', '#ffbe3c'];
  function confetti(t) {
    for (let i = 0; i < 40; i++) {
      const y = (RND[i + 100] * 1100 + t * (150 + RND[i] * 140)) % 1100 - 60;
      ctx.save();
      ctx.translate(RND[i + 50] * 1000 + bob(t + i, 2, 20), y); ctx.rotate(calm ? i : t * (2 + RND[i] * 3) + i);
      ctx.fillStyle = INK; ctx.fillRect(-12, -8, 24, 16);
      ctx.fillStyle = CONF[i % 4]; ctx.fillRect(-8, -4, 16, 8);
      ctx.restore();
    }
  }
  function hearts(t, x, y, n) {
    for (let i = 0; i < n; i++) {
      const u = (t * 0.45 + i / n) % 1, k = 0.7 + 0.5 * u;
      D.spr('heart', x + Math.sin(u * 7 + i * 2) * 30, y - u * 260, k, k, 0, 1 - u * u);
    }
  }
  // the dojo at dawn, as the intro's last panels show it (world x -1100..-340 through a small camera)
  const TK = 1000 / 760, TY = (y) => (720 - y) * TK, DECK = TY(40);
  function dojo(t) {
    const sm = M.sky, ci = M.city, wm = M.wall, cm = M.cliff;
    ctx.fillStyle = rgb(sm.top); ctx.fillRect(0, 0, 1000, 1000);
    ctx.drawImage(D.IM.sky, 0, TY(sm.y0 + sm.h * sm.scale), sm.w * sm.scale * TK, sm.h * sm.scale * TK);
    ctx.fillStyle = rgb(sm.bottom); ctx.fillRect(0, TY(sm.y0), 1000, 1000);
    D.spr('rays', 760, TY(470), 0.75, 0.75, t * 0.05); D.spr('sun', 760, TY(470), 0.75);
    ctx.drawImage(D.IM.city, -260 * TK, TY(ci.y0 + ci.h * ci.scale), ci.w * ci.scale * TK, ci.h * ci.scale * TK);
    const ww = wm.w * wm.scale;
    for (const x of [106 - ww, 106]) ctx.drawImage(D.IM.wall, x * TK, TY(wm.h * wm.scale), ww * TK, wm.h * wm.scale * TK);
    ctx.drawImage(D.IM.cliff, 0, TY(cm.y0), cm.w * TK, cm.h * TK);
  }
  function bubble(text, ax, ay, t, lean) {    // speech bubble, tail on (ax, ay); t: how long it has shown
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

  const KID = 935, FLOOR = 925;
  const PANELS = [
    { text: 'RACE DAY. THE WHOLE TOWN CAME TO SEE THE DUCK TRIATHLON.', sfx: [[0.3, 'quack']],
      draw(t) {
        dojo(t);
        hero('crouch', 760, DECK - Math.abs(bob(t, 5, 6)), -TK);
        spr('robo', 430, DECK - M.robo.foot * TK, TK);               // face to face, a little way apart
        confetti(t);
      } },
    { text: 'SWIM, BIKE, DIVE... AND OUR DUCK DUNKED FIRST!', sfx: [[0.5, 'splash'], [1.2, 'buy']],
      draw(t) {
        burst(500, 560, t, '#2f6fa8', '#4a8cc4');
        hero('happy', 520, 780 - Math.abs(bob(t, 4.2, 40)), 1.5);
        spr('robo_wet_dizzy', 170, 900 + bob(t, 3, 8), 0.9);
        if (t > 0.5) D.text('SPLOOSH!', 640, 300, 96 * pop(t, 0.5), '#9fd8ff');
        for (let i = 0; i < 3; i++) D.spr('sparkle', 360 + i * 160, 430 + bob(t + i, 5, 20), 1.2, 1.2, t * 2 + i);
      } },
    { text: 'THE KID WAS THERE. HE HAD SEEN IT ALL.', sfx: [[0.6, 'pop']],
      draw(t) {
        dojo(t);
        spr(t > 0.6 ? 'kid_wow' : 'kid_happy', 820, DECK + 60, 0.95);
        hero('stand', 330, DECK, TK);
        hearts(t, 580, 620, 4);
      } },
    { text: 'HIS DUCK HAD BEATEN ROBO-DUCK. HE WAS SO PROUD OF HIM.', sfx: [[0.4, 'buy']],
      draw(t) {
        burst(470, 520, t, '#4b3b8f', '#6653b0');
        spr('podium', 430, KID, 1.1);
        hero('happy', 430, KID - 150 * 1.1 - Math.abs(bob(t, 3, 10)), 1.15, true);
        const k = pop(t, 0.4);
        if (k) spr('trophy', 430, 470 + bob(t, 3, 5), k);
        spr('kid_happy', 820, KID, 1.0);
        spr('robo_stand_sad', 150, KID - 70, -0.9);
        confetti(t);
      } },
    { text: 'BUT THE OLD DUCK KNEW: A CHAMPION NEVER STOPS TRAINING.', sfx: [[0.6, 'quack']],
      draw(t) {
        dojo(t);
        duck('old_go', 470, DECK, TK);
        hero('crouch', 810, DECK, -TK, true);
        bubble('SAME TIME|TOMORROW,|KID!', 530, 680, t - 0.6, 0.9);
      } },
  ];

  // play it in the intro's player: swap our panels in, and the intro's back when it ends (or is skipped)
  D.ending = {
    panels: PANELS,
    play(then) {
      const P = D.story.panels, intro = P.splice(0, P.length, ...PANELS);
      D.game.mode = 'story'; D.game.modeT = 0; D.game.overlay = null;
      D.story.start(() => { P.splice(0, P.length, ...intro); D.game.mode = 'play'; then(); });
    },
  };
  console.assert(PANELS.every((p) => p.text.length < 90 && typeof p.draw === 'function'), 'ending panels malformed');
})();

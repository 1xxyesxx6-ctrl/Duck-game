/* Duck Dunk Diving - the world: camera, the old dojo pool at sunrise, duck, ring, splashes, particles.
   World units: x to the right from the diving board's edge, y UP from the water line.
   The other dojos (src/dojos.js) are the same yard in other paint, at another time of day: W.setLook() picks it. */
(function () {
  'use strict';
  const D = window.DDD, A = D.A, ctx = D.ctx;
  const W = (D.world = {
    GROUND: 606,         // top of the diving platform
    DUCKX: -20,          // where the duck stands (end of the board)
    POOL_L: A.meta.pool.left, DECK: A.meta.pool.deck,   // the pool's left wall, the near deck's top
    TOWER: { l: -200, r: 1080, b: -200, t: 960 },       // the part that must always be visible; a mini game can bring its own
    cam: { s: 1, x: 0, x0: 0, ox: 0, oy: 0 },
    clouds: [], bubbles: [], parts: [], pops: [], splashes: [],
  });
  W.view = W.TOWER;
  // the dojo's look: id names its images ('sky_neon' for 'sky'); sun: 'low' (rising or setting behind the town), 'high'
  // (noon) or 'moon' (night, with stars); clouds: how much they show
  W.look = { id: '', sun: 'low', clouds: 1 };
  W.setLook = (look) => { W.look = Object.assign({ id: '', sun: 'low', clouds: 1 }, look); };
  W.key = (name) => (W.look.id && A.meta[name + '_' + W.look.id] ? name + '_' + W.look.id : name);   // the dojo's own image, if it has one
  const rgb = (c) => 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')';
  W.X = (x) => W.cam.ox + x * W.cam.s;
  W.Y = (y) => W.cam.oy - y * W.cam.s;
  W.spr = (name, x, y, sc, rot, alpha) => {
    const k = (sc === undefined ? 1 : sc) * W.cam.s;
    D.spr(name, W.X(x), W.Y(y), k, k, rot || 0, alpha);
  };

  function rng(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // fit the view on screen; extra room becomes sky (top) and sea (bottom) on phones
  W.layout = function (view) {
    const v = (W.view = view || W.view), pw = v.r - v.l, ph = v.t - v.b;
    const s = Math.min(D.W / pw, D.H / ph);
    const extraW = D.W - pw * s, extraH = D.H - ph * s;
    W.cam.s = s;
    W.cam.x0 = extraW / 2 - v.l * s;
    W.cam.oy = extraH * (D.tall ? 0.58 : 0.5) + v.t * s;
    W.vt = W.cam.oy / s;
    W.vb = (W.cam.oy - D.H) / s;
    if (view) W.parts = [], W.pops = [], W.splashes = [];       // a new scene
    const x = view ? 0 : W.cam.x;                     // a resized window keeps its place
    W.scroll(0);
    initAmbient();
    W.scroll(x);
  };
  // slide the camera x units to the right (the sky stays, the town lags behind)
  W.scroll = function (x) {
    const c = W.cam;
    c.x = x;
    c.ox = c.x0 - x * c.s;
    W.vl = -c.ox / c.s;
    W.vr = (D.W - c.ox) / c.s;
    W.sunX = W.vl + (W.vr - W.vl) * (D.tall ? 0.76 : 0.86);
  };

  // keep x in sight: the run starts (at x0) with the coach in view, then the camera shows as much of what is coming as it can
  W.follow = function (x, x0) {
    const left = W.vl - W.cam.x, k = Math.max(0, Math.min(1, (x - x0) / 700));
    const lead = (W.vr - W.vl) * (D.tall ? 0.22 : 0.36), from = x0 - left;
    W.scroll(Math.max(0, x - left - from - (lead - from) * k * k * (3 - 2 * k)));
  };

  function initAmbient() {
    const R = rng(7);
    W.clouds = [];
    const span = W.vr - W.vl + 900;
    const top = Math.max(W.vt - 140, 920);
    const n = Math.max(3, Math.round((top - 640) / 240) + 2);
    for (let i = 0; i < n; i++) {
      W.clouds.push({ name: 'cloud' + (1 + (i % 3)), x: W.vl - 450 + R() * span, y: 680 + R() * (top - 680),
        sp: 7 + R() * 14, sc: 0.62 + R() * 0.45 });
    }
    W.stars = [];                                  // the night's: still, like the sky, twinkling each at its own pace
    for (let i = 0; i < 70; i++) W.stars.push({ x: R(), y: R(), ph: R() * 6.28, sp: 1.5 + R() * 2.5, big: R() < 0.25 });
    W.bubbles = [];
    W.bubDepth = Math.min(540, Math.max(150, -W.vb));
    const x0 = W.POOL_L + 40, nb = Math.round(((W.vr - x0) * W.bubDepth) / 60000) + 3;
    for (let i = 0; i < nb; i++) {
      W.bubbles.push({ x: x0 + R() * (W.vr - x0), y: -20 - R() * (W.bubDepth - 20), ph: R() * 6.28, sc: 0.5 + R() * 0.7, sp: 26 + R() * 40 });
    }
  }

  W.update = function (dt) {
    const span = W.vr - W.vl + 900, left = W.vl - W.cam.x - 450;
    for (const c of W.clouds) {
      c.x -= c.sp * dt;
      if (c.x < left) c.x += span;
    }
    for (const b of W.bubbles) { b.y += b.sp * dt; if (b.y > -14) b.y -= W.bubDepth; }
    for (let i = W.parts.length - 1; i >= 0; i--) {
      const p = W.parts[i];
      p.t += dt;
      if (p.t >= p.life) { W.parts.splice(i, 1); continue; }
      p.vy -= p.g * dt;
      if (p.drag) { const k = Math.max(0, 1 - p.drag * dt); p.vx *= k; p.vy *= k; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
    }
    for (let i = W.pops.length - 1; i >= 0; i--) { W.pops[i].t += dt; if (W.pops[i].t >= W.pops[i].life) W.pops.splice(i, 1); }
    for (let i = W.splashes.length - 1; i >= 0; i--) { W.splashes[i].t += dt; if (W.splashes[i].t >= 0.9) W.splashes.splice(i, 1); }
  };

  // far: 0 slides past with the pool, 1 stands still like the sky
  function tile(key, topY, far) {
    const m = A.meta[key], img = D.IM[key], ww = m.w * m.scale, wh = m.h * m.scale, s = W.cam.s, y = W.Y(topY), w = ww * s, h = wh * s, off = W.cam.x * far;
    for (let x = Math.floor((W.vl - off) / ww) * ww + off; x < W.vr; x += ww) ctx.drawImage(img, W.X(x), y, w + 1, h);
  }

  W.tile = tile;

  // scene: a mini game's own scenery in front of the skyline, instead of the dojo and its pool
  W.drawBack = function (t, scene) {
    const s = W.cam.s, M = A.meta, K = W.key, L = W.look, sm = M[K('sky')], se = M.sea, cm = M[K('cliff')], ci = M.city, wm = M.wall, pm = M.pool;
    ctx.fillStyle = rgb(sm.top);
    ctx.fillRect(0, 0, D.W, D.H);
    const skyB = W.Y(sm.y0);                      // the sky gradient sits on the skyline, not the water
    ctx.fillStyle = rgb(sm.bottom); ctx.fillRect(0, skyB, D.W, D.H - skyB);
    tile(K('sky'), sm.y0 + sm.h * sm.scale, 1);
    if (L.sun === 'moon') drawNight(t);
    else {
      const sy = L.sun === 'high' ? Math.min(820, W.vt - 40) : 470;    // the sun comes up behind the old town (or stands high at noon)
      W.spr('rays', W.sunX, sy, 1, t * 0.05);
      W.spr('sun', W.sunX, sy, 1);
    }
    for (const c of W.clouds) W.spr(c.name, c.x + W.cam.x, c.y, c.sc, 0, L.clouds);
    tile(K('city'), ci.y0 + ci.h * ci.scale, 0.8);
    if (scene) return scene();
    tile(K('wall'), wm.h * wm.scale, 0);
    tile('sea', 0, 0);
    const bottom = W.Y(-se.h * se.scale);
    if (bottom < D.H) { ctx.fillStyle = rgb(se.bottom); ctx.fillRect(0, bottom - 1, D.W, D.H - bottom + 1); }
    W.spr('glint', W.sunX + (Math.floor(t * 2.5) % 2 ? 5 : -5), -6, 1);
    const lane = W.vr - W.vl + 80;               // bubbles that scroll off the left come back on the right
    for (const b of W.bubbles) W.spr('bubble', b.x + lane * Math.max(0, Math.ceil((W.vl - 40 - b.x) / lane)) + Math.sin(t * 2 + b.ph) * 6, b.y, b.sc);
    // solid ground under the near deck down to the pool floor (below that the pool layer's ground and sewer
    // pipe run under everything), and the pool's left wall line
    const lx = W.X(pm.left);
    ctx.fillStyle = rgb(pm.ground); ctx.fillRect(0, W.Y(pm.deck), lx, (pm.deck - pm.floor) * s);
    ctx.fillStyle = '#1a1420'; ctx.fillRect(lx - 3 * s, W.Y(0), 6 * s, -pm.floor * s);
    ctx.drawImage(D.IM[K('cliff')], W.X(cm.x0), W.Y(cm.y0), cm.w * s, cm.h * s);
    if (D.tall) W.spr('sign', -150, W.GROUND - 2, 0.72); else W.spr('sign', -229, W.GROUND - 2, 1);
  };
  // the night sky: stars over the town (in screen space, as still as the sky), and the moon where the sun would rise
  function drawNight(t) {
    const top = Math.max(0, W.Y(W.vt)), bottom = W.Y(560), u = D.S ? 1 / D.S : 1;
    ctx.fillStyle = '#fffadc';
    for (const st of W.stars) {
      const x = st.x * D.W, y = top + st.y * (bottom - top), a = 0.45 + 0.55 * Math.abs(Math.sin(t * st.sp + st.ph));
      const k = Math.max(2 * u, (st.big ? 5 : 3) * W.cam.s);
      ctx.globalAlpha = a;
      ctx.fillRect(x - k, y - k / 3, 2 * k, (2 * k) / 3);
      ctx.fillRect(x - k / 3, y - k, (2 * k) / 3, 2 * k);
    }
    ctx.globalAlpha = 1;
    const low = W.vt < 800;                       // a game seen from close by has little sky: a smaller moon, lower
    W.spr('moon', W.sunX, low ? W.vt - 80 : 760, low ? 0.7 : 1);
  }

  // the duck and everything he wears. look: the item id per slot, like SAVE.wear (see items.js)
  function dress(x, y, pose, rot, sc, look) {
    const M = A.meta.duck;
    const put = (slot, at, fps) => {              // a drawing with a second frame ('hat_propeller2') moves
      const n = slot + '_' + look[slot];
      D.spr(A.frames[n + '2'] && Math.floor(D.t * fps) % 2 ? n + '2' : n, at[0], at[1]);
    };
    ctx.save();
    ctx.translate(x, y);
    if (rot) ctx.rotate(rot);
    ctx.scale(sc, sc);
    put('back', M.body[pose], 5);
    D.spr('duck_' + look.skin + '_' + pose, 0, 0);
    put('neck', M.head[pose], 5);
    put('face', M.head[pose], 5);
    put('hat', M.head[pose], 14);
    ctx.restore();
  }
  // (x, y) is the sprite anchor (body centre), rot in screen radians
  W.drawDuck = (x, y, pose, rot, look) => dress(W.X(x), W.Y(y), pose, rot, W.cam.s, look);
  W.drawDuckUI = (x, y, pose, sc, look) => dress(x, y, pose, 0, sc, look);    // the same on the screen, for menus
  W.footOf = (pose) => A.meta.duck.foot[pose];

  W.drawRing = function (part, x, sc, t, pop, bounce) {
    const k = sc * (pop < 1 ? 0.2 + 0.8 * easeOutBack(pop) : 1);
    const y = 6 + Math.sin(t * 2.2) * 3 - Math.sin(bounce * Math.PI) * 10 * bounce;
    if (part === 'back') {
      W.spr('ripple', x, 2, k * (1 + 0.08 * Math.sin(t * 3)), 0, 0.7);
      W.spr('ring_back', x, y, k);
    } else W.spr('ring_front', x, y, k);
  };

  function easeOutBack(t) { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); }
  W.easeOutBack = easeOutBack;

  // ---------------------------------------------------------------- effects
  W.part = function (o) {
    W.parts.push(Object.assign({ x: 0, y: 0, vx: 0, vy: 0, g: 900, life: 1, t: 0, rot: 0, vr: 0, sc: 1, name: 'drop', fade: true, drag: 0 }, o));
  };
  W.splash = function (x, sc) {
    W.splashes.push({ x: x, t: 0, sc: sc || 1 });
    for (let i = 0; i < 10; i++) {
      W.part({ name: 'drop', x: x + (Math.random() - 0.5) * 60, y: 10, vx: (Math.random() - 0.5) * 520 * sc,
        vy: 300 + Math.random() * 520 * sc, g: 1500, life: 0.9, sc: 0.6 + Math.random() * 0.5, rot: Math.random() * 6 });
    }
  };
  W.poof = function (x, y, n) {
    for (let i = 0; i < (n || 7); i++) {
      const a = (i / (n || 7)) * Math.PI * 2;
      W.part({ name: 'poof', x: x, y: y, vx: Math.cos(a) * 220, vy: Math.sin(a) * 220, g: 0, drag: 4, life: 0.5, sc: 0.8 + Math.random() * 0.5 });
    }
  };
  W.sparkles = function (x, y, n) {
    for (let i = 0; i < (n || 8); i++) {
      W.part({ name: 'sparkle', x: x, y: y, vx: (Math.random() - 0.5) * 600, vy: 200 + Math.random() * 500, g: 900,
        life: 0.8, sc: 0.8 + Math.random() * 0.8, vr: (Math.random() - 0.5) * 10 });
    }
  };
  W.feathers = function (x, y, n) {
    for (let i = 0; i < (n || 3); i++) {
      W.part({ name: 'feather', x: x - 20, y: y, vx: -60 - Math.random() * 120, vy: 60 + Math.random() * 120, g: 160,
        drag: 1.5, life: 1.3, sc: 0.55 + Math.random() * 0.3, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 6 });
    }
  };
  W.pop = function (text, x, y, size, color, life) {
    W.pops.push({ text: text, x: x, y: y, size: size || 70, color: color || '#ffffff', t: 0, life: life || 1.2 });
  };

  W.drawFx = function () {
    for (const sp of W.splashes) {
      const f = Math.floor(sp.t / 0.09);
      if (f < 4) W.spr('splash' + f, sp.x, 0, sp.sc);
      W.spr('ripple', sp.x, 2, sp.sc * (0.6 + sp.t * 1.4), 0, 1 - sp.t / 0.9);
    }
    for (const p of W.parts) W.spr(p.name, p.x, p.y, p.sc, p.rot, p.fade ? 1 - p.t / p.life : 1);
    for (const p of W.pops) {
      const k = Math.min(1, p.t / 0.18);
      const sz = p.size * W.cam.s * (0.5 + 0.5 * easeOutBack(k));
      const a = p.t > p.life - 0.3 ? (p.life - p.t) / 0.3 : 1;
      const big = p.size * W.cam.s * 1.05, hw = D.textW(p.text, big) / 2 + big * 0.18;   // half its width at the top of the bounce, with the outline
      D.text(p.text, Math.max(hw, Math.min(D.W - hw, W.X(p.x))), W.Y(p.y + p.t * 70), sz, p.color, 'center', a);   // always whole on the screen
    }
  };
})();

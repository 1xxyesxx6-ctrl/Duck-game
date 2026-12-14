/* Duck Dunk Diving - engine: canvas + input, assets, sprite/9-slice/bitmap-text drawing,
   synth audio, CrazyGames SDK wrapper, saving. Everything hangs off window.DDD. */
(function () {
  'use strict';
  const A = window.DDD_ASSETS;
  const D = (window.DDD = { A: A, t: 0 });
  const cv = document.getElementById('game');
  const ctx = cv.getContext('2d', { alpha: false });
  D.cv = cv;
  D.ctx = ctx;
  D.W = 1920; // logical width  (the short side of the screen is 1080 logical units, more in almost square windows)
  D.H = 1080; // logical height
  D.S = 1;    // backing-store pixels per logical unit
  D.tall = false;

  // ------------------------------------------------------------------ resize
  D.resize = function () {
    const cw = Math.max(1, window.innerWidth);
    const ch = Math.max(1, window.innerHeight);
    let dpr = Math.min(window.devicePixelRatio || 1, 3);
    while (cw * ch * dpr * dpr > 5.2e6 && dpr > 1) dpr -= 0.25;
    cv.style.width = cw + 'px';
    cv.style.height = ch + 'px';
    cv.width = Math.round(cw * dpr);
    cv.height = Math.round(ch * dpr);
    if (cw >= ch) { D.H = 1080; D.W = (1080 * cw) / ch; } else { D.W = 1080; D.H = (1080 * ch) / cw; }
    D.tall = D.W / D.H < 1.25;
    if (D.tall && D.H < 1440) { D.W *= 1440 / D.H; D.H = 1440; }   // the phone layout needs this much height
    D.S = cv.width / D.W;
    ctx.imageSmoothingEnabled = false;
    if (D.onResize) D.onResize();
  };

  // ------------------------------------------------------------------ input
  // ptr: the first finger (or the mouse). More fingers while it is down come as down2 / up2, with their own id: the
  // bike's GO and HOP can be held at once
  D.ptr = { x: 0, y: 0, down: false, mouse: false, id: -1 };
  const more = new Set();
  const emit = (type, a, b, c) => { if (D.input) D.input(type, a, b, c); };
  function toLogical(e) {
    const r = cv.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * D.W, ((e.clientY - r.top) / r.height) * D.H];
  }
  cv.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (D.ptr.down && e.pointerId !== D.ptr.id) {
      const p = toLogical(e);
      more.add(e.pointerId);
      try { cv.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      return emit('down2', p[0], p[1], e.pointerId);
    }
    const p = toLogical(e);
    D.ptr.x = p[0]; D.ptr.y = p[1];
    D.ptr.down = true; D.ptr.id = e.pointerId; D.ptr.mouse = e.pointerType === 'mouse';
    try { cv.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    D.audio.unlock();
    emit('down', p[0], p[1], e.pointerId);
  }, { passive: false });
  cv.addEventListener('pointermove', (e) => {
    if (D.ptr.down && e.pointerId !== D.ptr.id) return;
    const p = toLogical(e);
    if (e.pointerType === 'mouse') D.ptr.mouse = true;
    D.ptr.x = p[0]; D.ptr.y = p[1];
    emit('move', p[0], p[1]);
  });
  const up = (e) => {
    if (more.delete(e.pointerId)) { const p = toLogical(e); return emit('up2', p[0], p[1], e.pointerId); }
    if (!D.ptr.down || e.pointerId !== D.ptr.id) return;
    const p = toLogical(e);
    D.ptr.x = p[0]; D.ptr.y = p[1]; D.ptr.down = false; D.ptr.id = -1;
    emit(e.type === 'pointercancel' ? 'cancel' : 'up', p[0], p[1], e.pointerId);
  };
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);
  cv.addEventListener('contextmenu', (e) => e.preventDefault());
  const ACTION_KEYS = { Space: 1, Enter: 1, ArrowUp: 1, KeyW: 1, ArrowRight: 1, KeyD: 1 };    // the bike: up and W hop, the rest go
  window.addEventListener('keydown', (e) => {
    if (ACTION_KEYS[e.code]) {
      e.preventDefault();
      if (!e.repeat) { D.audio.unlock(); emit('keydown', e.code); }
    } else if (e.code === 'Escape' || e.code === 'KeyP') emit('escape');
  });
  window.addEventListener('keyup', (e) => {
    if (ACTION_KEYS[e.code]) { e.preventDefault(); emit('keyup', e.code); }
  });

  // ------------------------------------------------------------------ assets
  D.IM = {};
  D.load = function (onProgress, onDone) {
    const keys = Object.keys(A.images);
    let n = 0;
    keys.forEach((k) => {
      const img = new Image();
      img.onload = img.onerror = () => {
        n++;
        onProgress(n / keys.length);
        if (n === keys.length) onDone();
      };
      img.src = A.images[k];
      D.IM[k] = img;
    });
  };

  // ------------------------------------------------------------------ sprites
  const FR = A.frames;
  // draw a sprite frame with its anchor at (x, y) in the current transform
  D.spr = function (name, x, y, sx, sy, rot, alpha) {
    const f = FR[name];
    if (!f) return;
    const img = D.IM[f[0]];
    if (sx === undefined) sx = 1;
    if (sy === undefined) sy = sx;
    const fade = alpha !== undefined && alpha < 1;
    if (fade) { if (alpha <= 0) return; ctx.globalAlpha = alpha; }
    if (rot || sx < 0 || sy < 0) {
      ctx.save();
      ctx.translate(x, y);
      if (rot) ctx.rotate(rot);
      ctx.scale(sx, sy);
      ctx.drawImage(img, f[1], f[2], f[3], f[4], -f[5], -f[6], f[3], f[4]);
      ctx.restore();
    } else {
      ctx.drawImage(img, f[1], f[2], f[3], f[4], x - f[5] * sx, y - f[6] * sy, f[3] * sx, f[4] * sy);
    }
    if (fade) ctx.globalAlpha = 1;
  };

  // 9-slice: corners keep their size, edges stretch. Snapped to device pixels (no seams).
  D.nine = function (name, x, y, w, h, bs) {
    const f = FR[name];
    const b = A.nine[name];
    if (!f || !b) return;
    bs = bs || 1;
    const img = D.IM[f[0]];
    let l = b[0] * bs, t = b[1] * bs, r = b[2] * bs, bo = b[3] * bs;
    if (l + r > w) { const k = w / (l + r); l *= k; r *= k; }
    if (t + bo > h) { const k = h / (t + bo); t *= k; bo *= k; }
    const m = ctx.getTransform();
    const sx = [f[1], f[1] + b[0], f[1] + f[3] - b[2], f[1] + f[3]];
    const sy = [f[2], f[2] + b[1], f[2] + f[4] - b[3], f[2] + f[4]];
    const dx = [x, x + l, x + w - r, x + w].map((v) => Math.round(m.a * v + m.e));
    const dy = [y, y + t, y + h - bo, y + h].map((v) => Math.round(m.d * v + m.f));
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        const sw = sx[i + 1] - sx[i], sh = sy[j + 1] - sy[j];
        const dw = dx[i + 1] - dx[i], dh = dy[j + 1] - dy[j];
        if (sw > 0 && sh > 0 && dw > 0 && dh > 0) ctx.drawImage(img, sx[i], sy[j], sw, sh, dx[i], dy[j], dw, dh);
      }
    }
    ctx.restore();
  };

  // ------------------------------------------------------------------ bitmap text
  const FONTS = A.fonts;
  const tintCache = {};
  function tinted(key, color) {
    const ck = key + '|' + color;
    if (tintCache[ck]) return tintCache[ck];
    const src = D.IM[FONTS[key].img];
    if (!color || color === '#fff' || color === '#ffffff') return (tintCache[ck] = src);
    const c = document.createElement('canvas');
    c.width = src.width; c.height = src.height;
    const g = c.getContext('2d');
    g.drawImage(src, 0, 0);
    g.globalCompositeOperation = 'multiply';   // white fill takes the colour, black outline stays black
    g.fillStyle = color;
    g.fillRect(0, 0, c.width, c.height);
    g.globalCompositeOperation = 'destination-in';
    g.drawImage(src, 0, 0);
    return (tintCache[ck] = c);
  }
  const fontFor = (size) => (size > 46 ? 'big' : 'small');
  D.textW = function (str, size) {
    const F = FONTS[fontFor(size)];
    const s = size / F.cap;
    let w = 0, any = false;
    for (const ch of String(str)) {
      if (ch === ' ') { w += F.space; continue; }
      const g = F.glyphs[ch] || F.glyphs[ch.toUpperCase()];
      if (!g) continue;
      w += g[4]; any = true;
    }
    return Math.max(0, w - (any ? F.gap : 0)) * s;
  };
  // y is the vertical centre of the capital letters
  D.text = function (str, x, y, size, color, align, alpha) {
    str = String(str);
    const key = fontFor(size);
    const F = FONTS[key];
    const s = size / F.cap;
    const img = tinted(key, color);
    const w = D.textW(str, size);
    let pen = align === 'left' ? x : align === 'right' ? x - w : x - w / 2;
    const top = y - size / 2;
    const fade = alpha !== undefined && alpha < 1;
    if (fade) { if (alpha <= 0) return w; ctx.globalAlpha = alpha; }
    for (const ch of str) {
      if (ch === ' ') { pen += F.space * s; continue; }
      const g = F.glyphs[ch] || F.glyphs[ch.toUpperCase()];
      if (!g) continue;
      ctx.drawImage(img, g[0], g[1], g[2], g[3], pen - F.off * s, top - F.off * s, g[2] * s, g[3] * s);
      pen += g[4] * s;
    }
    if (fade) ctx.globalAlpha = 1;
    return w;
  };

  // ------------------------------------------------------------------ save
  D.store = {
    mem: {},
    get(k, def) {
      try {
        if (D.ads.dataOk()) { const v = D.ads.sdk.data.getItem('ddd_' + k); if (v != null) return JSON.parse(v); }
      } catch (e) { /* fall through */ }
      try { const v = window.localStorage.getItem('ddd_' + k); if (v != null) return JSON.parse(v); } catch (e) { /* no storage */ }
      return k in this.mem ? this.mem[k] : def;
    },
    set(k, v) {
      this.mem[k] = v;
      const s = JSON.stringify(v);
      try { if (D.ads.dataOk()) D.ads.sdk.data.setItem('ddd_' + k, s); } catch (e) { /* ignore */ }
      try { window.localStorage.setItem('ddd_' + k, s); } catch (e) { /* ignore */ }
    },
  };

  // ------------------------------------------------------------------ audio (all synthesised)
  const AU = (D.audio = { ctx: null, sfxOn: true, musicOn: true, muted: false, forceMute: false });
  AU.unlock = function () {
    if (!AU.ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        const c = (AU.ctx = new AC());
        AU.master = c.createGain(); AU.master.connect(c.destination);
        AU.sfx = c.createGain(); AU.sfx.connect(AU.master);
        AU.mus = c.createGain(); AU.mus.gain.value = 0; AU.mus.connect(AU.master);
        const len = c.sampleRate * 2;
        AU.noiseBuf = c.createBuffer(1, len, c.sampleRate);
        const d = AU.noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        AU.nextNote = 0; AU.step = 0;
        setInterval(scheduleMusic, 30);
      } catch (e) { AU.ctx = null; return; }
    }
    if (AU.ctx.state === 'suspended') AU.ctx.resume().catch(() => {});
    AU.apply();
  };
  AU.apply = function () {
    if (!AU.ctx) return;
    const t = AU.ctx.currentTime;
    AU.master.gain.setTargetAtTime(AU.muted || AU.forceMute ? 0 : 1, t, 0.04);
    AU.sfx.gain.setTargetAtTime(AU.sfxOn ? 0.8 : 0, t, 0.02);
    AU.mus.gain.setTargetAtTime(AU.musicOn ? 0.13 : 0, t, 0.25);
  };
  AU.setMuted = function (m) { AU.muted = m; AU.apply(); };
  function live() { return AU.ctx && AU.ctx.state === 'running' && AU.sfxOn; }
  function tone(type, f0, f1, dur, vol, delay, filt, dest) {
    const c = AU.ctx;
    const t = c.currentTime + (delay || 0);
    const o = c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = o;
    if (filt) {
      const q = c.createBiquadFilter();
      q.type = filt.type;
      q.frequency.setValueAtTime(filt.f0, t);
      if (filt.f1) q.frequency.exponentialRampToValueAtTime(filt.f1, t + dur);
      q.Q.value = filt.q || 1;
      o.connect(q); node = q;
    }
    node.connect(g); g.connect(dest || AU.sfx);
    o.start(t); o.stop(t + dur + 0.05);
  }
  function noise(dur, vol, delay, filt, dest) {
    const c = AU.ctx;
    const t = c.currentTime + (delay || 0);
    const s = c.createBufferSource();
    s.buffer = AU.noiseBuf;
    const q = c.createBiquadFilter();
    q.type = filt ? filt.type : 'lowpass';
    q.frequency.setValueAtTime(filt ? filt.f0 : 2000, t);
    if (filt && filt.f1) q.frequency.exponentialRampToValueAtTime(filt.f1, t + dur);
    q.Q.value = filt && filt.q ? filt.q : 0.8;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(q); q.connect(g); g.connect(dest || AU.sfx);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
  }
  const SFX = {
    pop() { tone('sine', 560, 280, 0.09, 0.28); },
    crack() { noise(0.08, 0.4, 0, { type: 'bandpass', f0: 2600, q: 2.5 }); tone('square', 1900, 700, 0.04, 0.08); noise(0.05, 0.25, 0.07, { type: 'bandpass', f0: 3400, q: 3 }); },
    quack() {
      tone('sawtooth', 360, 250, 0.17, 0.2, 0, { type: 'bandpass', f0: 1400, f1: 760, q: 4 });
      tone('square', 360, 260, 0.17, 0.05, 0, { type: 'lowpass', f0: 1100 });
    },
    flap() { noise(0.09, 0.3, 0, { type: 'lowpass', f0: 1100, f1: 300 }); },
    whoosh() { noise(0.34, 0.24, 0, { type: 'bandpass', f0: 380, f1: 1900, q: 1.3 }); },
    dip() { noise(0.2, 0.16, 0, { type: 'lowpass', f0: 2000, f1: 320 }); },
    splash() { noise(0.6, 0.45, 0, { type: 'lowpass', f0: 3000, f1: 260 }); tone('sine', 190, 55, 0.3, 0.3); },
    bonk() { tone('square', 240, 110, 0.13, 0.16, 0, { type: 'lowpass', f0: 1400 }); noise(0.05, 0.2, 0, { type: 'bandpass', f0: 900 }); },
    thud() { tone('sine', 150, 62, 0.13, 0.3); noise(0.07, 0.22, 0, { type: 'lowpass', f0: 700, f1: 200 }); },
    dunk(perfect) {
      noise(0.35, 0.3, 0, { type: 'lowpass', f0: 2600, f1: 400 });
      const notes = perfect ? [659, 784, 988, 1319] : [523, 659, 784];
      notes.forEach((f, i) => tone('triangle', f, 0, 0.16, 0.2, 0.06 + i * 0.07));
      if (perfect) tone('sine', 2093, 0, 0.3, 0.08, 0.36);
    },
    coin() { tone('square', 988, 0, 0.06, 0.09, 0, { type: 'lowpass', f0: 4000 }); tone('square', 1319, 0, 0.12, 0.09, 0.06, { type: 'lowpass', f0: 4000 }); },
    buy() { SFX.coin(); tone('triangle', 784, 0, 0.18, 0.18, 0.12); tone('triangle', 1047, 0, 0.3, 0.18, 0.2); },
    fail() {
      tone('sawtooth', 311, 294, 0.26, 0.15, 0, { type: 'lowpass', f0: 1000 });
      tone('sawtooth', 294, 277, 0.26, 0.15, 0.3, { type: 'lowpass', f0: 950 });
      tone('sawtooth', 277, 196, 0.7, 0.15, 0.6, { type: 'lowpass', f0: 900, f1: 400 });
    },
    nope() { tone('square', 200, 150, 0.14, 0.12, 0, { type: 'lowpass', f0: 900 }); },
  };
  AU.play = function (name, arg) { if (live() && SFX[name]) { try { SFX[name](arg); } catch (e) { /* ignore */ } } };
  // the rising charge hum while holding
  AU.chargeStart = function () {
    if (!live()) return;
    const c = AU.ctx;
    AU.chg = c.createOscillator(); AU.chg.type = 'triangle';
    AU.chgG = c.createGain();
    AU.chgG.gain.setValueAtTime(0.0001, c.currentTime);
    AU.chgG.gain.exponentialRampToValueAtTime(0.09, c.currentTime + 0.05);
    AU.chg.connect(AU.chgG); AU.chgG.connect(AU.sfx);
    AU.chg.frequency.value = 180;
    AU.chg.start();
  };
  AU.chargeSet = function (p) { if (AU.chg) AU.chg.frequency.setTargetAtTime(180 + p * 520, AU.ctx.currentTime, 0.02); };
  AU.chargeStop = function () {
    if (!AU.chg) return;
    const c = AU.ctx;
    try { AU.chgG.gain.setTargetAtTime(0.0001, c.currentTime, 0.02); AU.chg.stop(c.currentTime + 0.1); } catch (e) { /* ignore */ }
    AU.chg = null;
  };

  // bouncy little loop: C - Am - F - G
  const MEL = [76, 0, 79, 0, 81, 79, 76, 0, 72, 0, 74, 76, 0, 74, 72, 0, 77, 0, 81, 0, 84, 81, 77, 0, 79, 0, 77, 74, 0, 76, 79, 0];
  const BAS = [48, 0, 55, 0, 48, 0, 55, 0, 45, 0, 52, 0, 45, 0, 52, 0, 41, 0, 48, 0, 41, 0, 48, 0, 43, 0, 50, 0, 43, 0, 50, 0];
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  function scheduleMusic() {
    const c = AU.ctx;
    if (!c || c.state !== 'running' || !AU.musicOn) { if (c) AU.nextNote = c.currentTime + 0.05; return; }
    const stepDur = 60 / 118 / 2;
    if (AU.nextNote < c.currentTime) AU.nextNote = c.currentTime + 0.05;
    while (AU.nextNote < c.currentTime + 0.15) {
      const i = AU.step % 32;
      const d = AU.nextNote - c.currentTime;
      if (MEL[i]) tone('triangle', hz(MEL[i]), 0, 0.22, 0.5, d, null, AU.mus);
      if (BAS[i]) tone('square', hz(BAS[i]), 0, 0.26, 0.32, d, { type: 'lowpass', f0: 520 }, AU.mus);
      if (i % 2 === 1) noise(0.04, 0.12, d, { type: 'highpass', f0: 6000 }, AU.mus);
      AU.step++;
      AU.nextNote += stepDur;
    }
  }

  // ------------------------------------------------------------------ CrazyGames SDK v3 wrapper
  // Real ads only run on CrazyGames (or localhost, where the SDK shows its own demo ads).
  // Anywhere else a clearly labelled placeholder runs so the ad moments can be seen and tested.
  const AD = (D.ads = { sdk: null, env: 'none', live: false, busy: false, lastMid: -1e9, demo: null, onState: null });
  AD.init = function () {
    return new Promise((resolve) => {
      let done = false;
      const fin = () => { if (!done) { done = true; resolve(); } };
      setTimeout(fin, 2500);
      try {
        const CG = window.CrazyGames;
        if (!CG || !CG.SDK) return fin();
        Promise.resolve(CG.SDK.init()).then(() => {
          AD.sdk = CG.SDK;
          AD.env = AD.sdk.environment;
          AD.live = AD.env === 'crazygames' || AD.env === 'local';
          try {
            if (AD.live && AD.sdk.game.settings) AU.forceMute = !!AD.sdk.game.settings.muteAudio;
            if (AD.live && AD.sdk.game.addSettingsChangeListener) {
              AD.sdk.game.addSettingsChangeListener((s) => { AU.forceMute = !!s.muteAudio; AU.apply(); });
            }
          } catch (e) { /* optional */ }
          fin();
        }).catch(fin);
      } catch (e) { fin(); }
    });
  };
  AD.dataOk = () => AD.live && AD.env === 'crazygames' && AD.sdk && AD.sdk.data;
  AD.call = function (fn) { try { if (AD.live) fn(AD.sdk); } catch (e) { /* ignore */ } };
  AD.gameplayStart = () => AD.call((s) => s.game.gameplayStart());
  AD.gameplayStop = () => AD.call((s) => s.game.gameplayStop());
  AD.happy = () => AD.call((s) => s.game.happytime());
  AD.loadingStart = () => AD.call((s) => s.game.loadingStart());
  AD.loadingStop = () => AD.call((s) => s.game.loadingStop());
  AD.show = function (type, done) {
    if (AD.busy) return done(false);
    AD.busy = true;
    const start = () => { AU.setMuted(true); if (AD.onState) AD.onState(true); };
    const finish = (ok) => {
      if (!AD.busy) return;
      AD.busy = false;
      AU.setMuted(false);
      if (AD.onState) AD.onState(false);
      done(ok);
    };
    if (AD.live) {
      try {
        AD.sdk.ad.requestAd(type, { adStarted: start, adFinished: () => finish(true), adError: () => finish(false) });
      } catch (e) { finish(false); }
    } else {
      start();
      AD.demo = { type: type, t: 0, dur: type === 'rewarded' ? 3 : 2, finish: finish };
    }
  };
  // midgame ads only at natural breaks, and never more than once every 80 s from our side
  AD.midgame = function (done) {
    const now = performance.now() / 1000;
    if (now - AD.lastMid < 80) return done(false);
    AD.lastMid = now;
    AD.show('midgame', done);
  };
  AD.rewarded = function (done) { AD.show('rewarded', done); };
})();

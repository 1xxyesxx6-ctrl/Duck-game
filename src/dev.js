/* Duck Dunk Diving - the dev add-on: a developer panel inside the game, for the developer only.

   LOCKED (what every player has): it does nothing and shows nothing. To unlock a device, press ` (the key under Esc) or hold
   three fingers on the screen for a second and a half: a box asks for the passphrase. The game keeps only a salted hash of it
   (KEY below: PBKDF2, 300000 rounds), so reading this file does not give it away. The device then remembers it was unlocked,
   until LOCK in the panel. tools/dev_pass.js sets a new passphrase, and so does NEW PASSPHRASE in the panel.

   What this is not: a lock on the game. The game runs in the player's own browser, and they can change their own saved game
   from its console whatever this file does. What it does: keeps the panel out of the players' sight, and keeps the developer's
   own testing out of the play stats (a dev device sends none). Leave this file, and its script tag, out of a portal upload.

   UNLOCKED: a DEV button at the bottom of the screen, and the panel: bread, levels, everything open, any game on any
   difficulty at any dojo, a coach to pick, the clock moved on a day at a time (for the daily gift and goals), slow motion,
   the play stats the game would send (shown, never sent), and a tally of what ended each run. Opening it while playing pauses. */
(function () {
  'use strict';
  const D = window.DDD;
  if (/crazygames/i.test(location.hostname + ' ' + document.referrer)) return;     // never on the portal
  const S = D.shell, SAVE = S.SAVE, G = S.G, R = S.R, T = D.track;

  // the passphrase as a salted hash: PBKDF2-SHA256 of it in lower case, without spaces or dashes
  const KEY = { iter: 300000, salt: 'c056ef8e836501a3699b915daccc9bc7', hash: '25792d60b83043a8883ffee7f1dbbbc8c65dbbc70be6374a64fcb5926e2f1d3e' };
  const FLAG = 'ddd_dev', ENDS = 'ddd_dev_ends', DAY = 864e5;
  const get = (k) => { try { return JSON.parse(window.localStorage.getItem(k)); } catch (e) { return null; } };
  const put = (k, v) => { try { window.localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* no storage: nothing is kept */ } };
  const drop = (k) => { try { window.localStorage.removeItem(k); } catch (e) { /* no storage */ } };

  const dev = (D.dev = { on: false, days: 0 });         // days: how far the clock is moved on
  const ends = get(ENDS) || {};                          // 'bike:gap' -> how many runs it ended, on this device
  const lines = [];                                      // the play stats the game would send, newest first
  const sel = { game: 'bike', tier: 0, dojo: null };     // what START starts
  let panel = null, gateEl = null, logEl = null, endsEl = null, note = '', hashOut = '', wipeAt = 0;

  // ---------------------------------------------------------------- the passphrase
  const norm = (s) => String(s).toLowerCase().replace(/[\s-]+/g, '');      // a phone capitalises the first letter
  const hex = (b) => Array.from(new Uint8Array(b), (v) => v.toString(16).padStart(2, '0')).join('');
  const canHash = () => !!(window.crypto && window.crypto.subtle);
  async function derive(pass, salt, iter) {
    const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(norm(pass)), 'PBKDF2', false, ['deriveBits']);
    const s = Uint8Array.from(salt.match(/../g) || [], (h) => parseInt(h, 16));
    return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: s, iterations: iter }, k, 256));
  }

  // ---------------------------------------------------------------- a little page furniture (set with style properties: no stylesheet)
  const MONO = 'ui-monospace, Menlo, Consolas, monospace', INK = '#fff6dc', GOLD = '#ffd640', SKY = '#9fd8ff', RED = '#ff8a7a', GREEN = '#7ad25f';
  const ON = { background: '#5a4d7a', color: '#ffffff' }, DANGER = { color: RED };
  const el = (tag, css, text) => { const e = document.createElement(tag); if (css) Object.assign(e.style, css); if (text != null) e.textContent = text; return e; };
  const add = (p, ...kids) => { kids.forEach((k) => { if (k) p.appendChild(k); }); return p; };
  const FIELD = { font: '600 13px ' + MONO, color: GOLD, background: '#2d2540', border: '1px solid #5a4d7a', borderRadius: '6px', margin: '2px', minHeight: '36px' };
  const btn = (text, fn, css) => {
    const b = el('button', Object.assign({ padding: '8px 10px', cursor: 'pointer', touchAction: 'manipulation', userSelect: 'none' }, FIELD, css), text);
    b.type = 'button';
    b.addEventListener('click', fn);
    return b;
  };
  const menu = (opts, val, fn) => {                    // a drop-down: opts [[value, text]]
    const s = el('select', Object.assign({ padding: '6px 4px' }, FIELD));
    opts.forEach(([v, t]) => { const o = el('option', null, t); o.value = v; s.appendChild(o); });
    s.value = String(val);
    s.addEventListener('change', () => fn(s.value));
    return s;
  };
  const field = (ph, id) => {
    const i = el('input', { width: '100%', boxSizing: 'border-box', margin: '3px 0', padding: '9px', font: '14px ' + MONO, color: INK, background: '#120d18',
      border: '1px solid #5a4d7a', borderRadius: '6px', userSelect: 'text', webkitUserSelect: 'text' });
    Object.assign(i, { type: 'password', placeholder: ph, autocomplete: 'off', autocapitalize: 'off', spellcheck: false });
    i.setAttribute('autocorrect', 'off');
    if (id) i.id = id;
    return i;
  };
  const row = (...k) => add(el('div', { display: 'flex', flexWrap: 'wrap', alignItems: 'center' }), ...k);
  const label = (t, css) => el('span', Object.assign({ margin: '0 6px', color: INK }, css), t);
  const sect = (title, ...k) => add(el('div', { margin: '12px 0 0', paddingTop: '8px', borderTop: '1px solid #3a2f52' }),
    el('div', { color: SKY, font: '700 12px ' + MONO, letterSpacing: '1px', margin: '0 0 4px' }, title), ...k);
  const quiet = (e) => { ['keydown', 'keyup'].forEach((t) => e.addEventListener(t, (ev) => ev.stopPropagation())); return e; };   // typing here is not the game's input

  // ---------------------------------------------------------------- what the panel can do
  const lvPts = (L) => 5 * L * (L - 1);                  // the points that make level L
  function setLevel(id, L) { SAVE.stats[id + '_pts'] = lvPts(Math.max(1, Math.min(15, L))); }
  // the races before this dojo counted as won, so it is open
  function openDojo(d) {
    for (const e of D.DOJOS.slice(0, D.DOJOS.indexOf(d))) SAVE.stats[D.dojos.winsKey(e)] = Math.max(1, S.num(D.dojos.winsKey(e)));
    SAVE.stats.race_wins = Math.max(S.num('race_wins'), D.DOJOS.indexOf(d));
  }
  function setCoach(c) {
    openDojo(D.DOJOS.find((d) => d.coach === c.id));
    SAVE.coach = c.id;
    D.emit('coach', { coach: c.id });
  }
  function unlock() {
    D.games.forEach((g) => { if (g.need) SAVE.stats[g.need.stat] = Math.max(S.num(g.need.stat), g.need.n); });
    D.ITEMS.forEach((it) => { if (SAVE.own.indexOf(it.id) < 0) SAVE.own.push(it.id); });
    openDojo(D.DOJOS[D.DOJOS.length - 1]);
  }
  function skip() { SAVE.intro = true; D.games.forEach((g) => { SAVE.told[g.id] = true; }); SAVE.told.race_end = true; }
  // any game on any difficulty at any dojo: it opens that difficulty (sets the game's level to the one that does) and no lesson stands in the way
  function play(id, tier, dojo) {
    shut();
    SAVE.told[id] = true;
    if (S.level(id) < S.TIERS[tier].lv) setLevel(id, S.TIERS[tier].lv);
    const d = D.DOJOS.find((x) => x.id === dojo);
    if (d) { openDojo(d); if (d.id !== SAVE.dojo) D.dojos.travel(d); }
    S.save();
    D.debug.startRun(id, tier);
  }
  function clock(n) {                                    // n days on (0: back to the real day)
    dev.days = n ? dev.days + n : 0;
    put(FLAG, { v: 1, days: dev.days });
    D.daily.roll();
    if (G.mode !== 'play') S.setMode('home');            // back home, where the new day's gift pops up
  }
  function newDay() { for (const k in SAVE.daily) delete SAVE.daily[k]; D.daily.roll(); }
  function lock() { drop(FLAG); location.reload(); }
  function wipe() {
    if (Date.now() - wipeAt > 3000) {
      const ask = 'tap again within 3 s to wipe the saved game';
      wipeAt = Date.now(); note = ask;
      setTimeout(() => { if (note === ask) note = ''; render(); }, 3100);       // the button asks no more
      return render();
    }
    D.store.set = () => {};                              // nothing writes it back while the page goes
    drop('ddd_save');
    location.reload();
  }
  function copy(text) {
    const done = () => { note = 'copied'; render(); }, fail = () => { note = 'could not copy: select the text'; render(); };
    try { navigator.clipboard.writeText(text).then(done, fail); } catch (e) { fail(); }
  }
  async function makeHash(a, b) {
    if (norm(a).length < 10) note = 'use at least 10 letters or numbers';
    else if (norm(a) !== norm(b)) note = 'the two do not match';
    else if (!canHash()) note = 'needs https or localhost';
    else {
      const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
      hashOut = 'iter: ' + KEY.iter + ", salt: '" + salt + "', hash: '" + (await derive(a, salt, KEY.iter)) + "'";
      note = 'give the developer this line';
    }
    render();
  }

  // ---------------------------------------------------------------- the play stats, watched
  function watch(name, p) {
    const kv = Object.keys(p).filter((k) => p[k] !== undefined && p[k] !== null).map((k) => k + '=' + p[k]).join(' ');
    lines.unshift(name + (kv ? ' ' + kv : ''));
    if (lines.length > 80) lines.pop();
    if (name === 'run_end' && p.how === 'over' && p.end) { const k = p.game + ':' + p.end; ends[k] = (ends[k] || 0) + 1; put(ENDS, ends); }
    paintLog();
  }
  function endsText() {
    const by = {};
    Object.keys(ends).sort().forEach((k) => { const [g, e] = k.split(':'); (by[g] = by[g] || []).push(e + ' ' + ends[k]); });
    return Object.keys(by).map((g) => g + ': ' + by[g].join(', ')).join('\n') || 'no run has ended yet';
  }
  function paintLog() {
    if (logEl) logEl.textContent = lines.slice(0, 15).join('\n') || 'nothing yet';
    if (endsEl) endsEl.textContent = endsText();
  }

  // ---------------------------------------------------------------- the panel
  const act = (fn, msg) => () => { const m = fn(); S.save(); note = (typeof m === 'string' ? m : msg) || ''; render(); };
  const pre = (css) => el('pre', Object.assign({ margin: '4px 0', maxHeight: '170px', overflow: 'auto', whiteSpace: 'pre-wrap', wordBreak: 'break-all', font: '11px/1.35 ' + MONO,
    background: '#120d18', padding: '6px', borderRadius: '6px', color: INK }, css));
  function render() {
    if (!panel) return;
    const top = panel.scrollTop, speed = D.timeScale || 1, passA = field('new passphrase', 'dddev-new'), passB = field('again', 'dddev-again');
    panel.textContent = '';
    logEl = pre(); endsEl = pre({ color: SKY });
    const out = el('textarea', { width: '100%', boxSizing: 'border-box', height: '70px', font: '11px ' + MONO, color: INK, background: '#120d18', border: '1px solid #5a4d7a', borderRadius: '6px', userSelect: 'text', webkitUserSelect: 'text' });
    out.readOnly = true; out.value = hashOut; out.id = 'dddev-hash';
    add(panel,
      add(el('div', { display: 'flex', alignItems: 'center', justifyContent: 'space-between' }), el('b', { color: GOLD, font: '800 18px ' + MONO }, 'DEV'), btn('CLOSE', shut)),
      el('div', { color: SKY, margin: '2px 0' }, 'play stats: OFF (none is sent) | clock: ' + (dev.days ? '+' + dev.days + ' days' : 'real') + ' | speed x' + speed),
      el('div', { color: INK, margin: '2px 0' }, 'bread ' + SAVE.bread + ' | dojo ' + SAVE.dojo + ' | coach ' + SAVE.coach),
      el('div', { color: GREEN, minHeight: '16px', margin: '2px 0' }, note),
      sect('PROGRESS',
        row(btn('+100 BREAD', act(() => { SAVE.bread += 100; })), btn('+1000', act(() => { SAVE.bread += 1000; }))),
        ...D.games.map((g) => row(label(g.name + ' LV ' + S.level(g.id), { minWidth: '130px' }),
          btn('-', act(() => setLevel(g.id, S.level(g.id) - 1))), btn('+', act(() => setLevel(g.id, S.level(g.id) + 1))))),
        row(btn('UNLOCK EVERYTHING', act(unlock, 'games, items and dojos are open')), btn('SKIP LESSONS', act(skip, 'no lessons, no story')))),
      sect('PLAY (opens the difficulty: sets the level)',
        row(menu(D.games.map((g) => [g.id, g.name]), sel.game, (v) => { sel.game = v; }), menu(S.TIERS.map((t, i) => [i, t.name]), sel.tier, (v) => { sel.tier = +v; }),
          menu(D.DOJOS.map((d) => [d.id, d.id.toUpperCase()]), sel.dojo, (v) => { sel.dojo = v; })),
        row(btn('START', () => play(sel.game, sel.tier, sel.dojo), { color: GREEN }), btn('+10 SCORE', act(() => { if (G.mode === 'play') R.score += 10; })),
          btn('END RUN', act(() => { if (G.mode === 'play') D.debug.gameOver(); }))),
        row(label('SPEED'), ...[[1, 'x1'], [0.5, 'x1/2'], [0.25, 'x1/4']].map(([v, t]) => btn(t, act(() => { D.timeScale = v; }), speed === v ? ON : null)))),
      sect('DOJO AND COACH',
        row(label('DOJO', { minWidth: '56px' }), ...D.DOJOS.map((d) => btn(d.id.toUpperCase(), act(() => { openDojo(d); D.dojos.travel(d); }, 'at the ' + d.name), SAVE.dojo === d.id ? ON : null))),
        row(label('COACH', { minWidth: '56px' }), ...D.COACHES.map((c) => btn(c.id.toUpperCase(), act(() => setCoach(c), 'coach: ' + c.name), SAVE.coach === c.id ? ON : null)))),
      sect('TIME (the daily gift and goals)',
        row(btn('+1 DAY', act(() => clock(1), 'a day on')), btn('+7 DAYS', act(() => clock(7), 'a week on')), btn('BACK TO NOW', act(() => clock(0), 'the real day')),
          btn('NEW DAY', act(() => newDay(), 'gift and goals start again')))),
      sect('PLAY STATS (shown here, never sent)', logEl, row(btn('COPY', () => copy(lines.join('\n'))), btn('CLEAR', act(() => { lines.length = 0; })))),
      sect('WHAT ENDED RUNS (on this device)', endsEl, row(btn('CLEAR TALLY', act(() => { Object.keys(ends).forEach((k) => delete ends[k]); put(ENDS, ends); })))),
      sect('NEW PASSPHRASE',
        el('div', { color: INK, font: '11px ' + MONO }, 'Type one twice. You get a line to give the developer for src/dev.js. The passphrase itself never leaves this device.'),
        passA, passB, row(btn('MAKE THE LINE', () => makeHash(passA.value, passB.value)), hashOut ? btn('COPY', () => copy(hashOut)) : null), out),
      sect('THIS DEVICE', row(btn('LOCK', lock, DANGER), btn(Date.now() - wipeAt < 3000 ? 'TAP AGAIN TO WIPE' : 'WIPE SAVE', wipe, DANGER))));
    paintLog();
    panel.scrollTop = top;
  }
  function open() {
    if (panel) return render();
    if (G.mode === 'play' && !G.overlay) D.input('escape');        // the game waits
    sel.dojo = sel.dojo || SAVE.dojo;
    panel = quiet(el('div', { position: 'fixed', top: '0', right: '0', bottom: '0', width: 'min(390px, 100vw)', boxSizing: 'border-box', overflowY: 'auto', padding: '10px 10px 30px',
      zIndex: 50, background: 'rgba(26,20,32,0.97)', borderLeft: '3px solid ' + GOLD, color: INK, font: '13px/1.4 ' + MONO, touchAction: 'pan-y', userSelect: 'text', webkitUserSelect: 'text' }));
    panel.id = 'dddev';
    document.body.appendChild(panel);
    render();
  }
  function shut() { if (panel) { panel.remove(); panel = logEl = endsEl = null; } }

  // ---------------------------------------------------------------- the door: the passphrase box
  function gate() {
    if (gateEl) return;
    let busy = false;
    const msg = el('div', { minHeight: '18px', margin: '4px 0', color: RED }), inp = field('passphrase', 'dddev-pass');
    const hide = () => { if (gateEl) { gateEl.remove(); gateEl = null; } };
    async function check() {
      if (busy) return;
      if (!canHash()) { msg.textContent = 'needs https or localhost'; return; }
      busy = true; msg.style.color = SKY; msg.textContent = '...';
      let good = false;
      try { good = (await derive(inp.value, KEY.salt, KEY.iter)) === KEY.hash; } catch (e) { /* not it */ }
      busy = false;
      if (!gateEl) return;
      if (!good) { msg.style.color = RED; msg.textContent = 'no'; inp.value = ''; return; }
      put(FLAG, { v: 1, days: 0 });
      hide(); arm(); open();
    }
    const card = add(el('div', { background: 'rgba(26,20,32,0.98)', border: '2px solid ' + GOLD, borderRadius: '10px', padding: '14px', width: 'min(320px, 86vw)', font: '13px ' + MONO, color: INK }),
      el('div', { color: GOLD, font: '800 16px ' + MONO, margin: '0 0 6px' }, 'DEV'), inp, msg, row(btn('OK', check, { color: GREEN }), btn('CANCEL', hide)));
    gateEl = quiet(add(el('div', { position: 'fixed', top: '0', right: '0', bottom: '0', left: '0', zIndex: 60, background: 'rgba(0,0,0,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center' }), card));
    gateEl.id = 'dddev-gate';
    gateEl.addEventListener('keydown', (e) => { if (e.key === 'Enter') check(); else if (e.key === 'Escape') hide(); });
    gateEl.addEventListener('pointerdown', (e) => { if (e.target === gateEl) hide(); });
    document.body.appendChild(gateEl);
    inp.focus();
  }
  // a dev device: the clock can be moved on, the play stats are watched and not sent, and a DEV button shows
  function arm() {
    if (dev.on) return;
    dev.on = true;
    const base = D.now;
    D.now = () => base() + dev.days * DAY;
    T.tap = watch;
    const chip = btn('DEV', () => door(), { position: 'fixed', left: '50%', bottom: '6px', transform: 'translateX(-50%)', zIndex: 40, opacity: 0.4, minHeight: '26px', padding: '4px 10px', margin: '0' });
    chip.id = 'dddev-chip';
    document.body.appendChild(chip);
  }
  const door = () => (dev.on ? (panel ? shut() : open()) : gate());

  window.addEventListener('keydown', (e) => {            // ` opens and closes the panel; Esc closes it, and the game does not hear that Esc
    if (e.code === 'Escape' && panel) { e.preventDefault(); e.stopPropagation(); shut(); return; }
    if (e.code !== 'Backquote' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    e.preventDefault();
    door();
  }, true);
  const fingers = new Set();                             // three fingers down for 1.5 s
  let held = 0;
  window.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch') return;
    if (e.isPrimary) fingers.clear();                    // a new gesture starts with its first finger
    fingers.add(e.pointerId);
    if (fingers.size === 3 && !held) held = setTimeout(() => { held = 0; if (fingers.size >= 3) door(); }, 1500);
  }, true);
  const lift = (e) => { fingers.delete(e.pointerId); if (fingers.size < 3 && held) { clearTimeout(held); held = 0; } };
  window.addEventListener('pointerup', lift, true);
  window.addEventListener('pointercancel', lift, true);

  const saved = get(FLAG);
  if (saved && saved.v === 1) { dev.days = +saved.days || 0; arm(); }
})();

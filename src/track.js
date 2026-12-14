/* Duck Dunk Diving - play stats: how people play, so the game can get better. Which games they pick and for how long, how
   far they get, where they stop, what they buy and wear, which ads they take, how often they come back.
   Anonymous: a random id made on this device, no names, no account. Players turn it off in SETTINGS > PLAY STATS.
   Where it goes: ByteBrew (free game analytics, a CrazyGames partner) once its two keys are in KEYS below; until then
   nowhere. Add ?stats=log to the game's address to watch every event in the browser console. ANALYTICS.md lists them. */
(function () {
  'use strict';
  const D = window.DDD, S = D.shell, SAVE = S.SAVE, AD = D.ads;
  const VERSION = '1.1.0';
  // the game's app ID and SDK key, from its page on ByteBrew (see ANALYTICS.md). Empty: nothing is sent anywhere
  const KEYS = Object.assign({ app: '', key: '' }, window.DDD_STATS_KEYS || {});
  const SDK = 'https://cdn.jsdelivr.net/npm/bytebrew-web-sdk@1.0.1/dist/ByteBrewSDK.js';
  const SDK_HASH = 'sha384-di734uHuHhxMSSv5hH6Skh1j3soOHcqbySslpMRQjCuuJemSd8rjf3QIUWGNln4L';
  const LOG = /[?&]stats=log\b/.test(location.search);
  const host = location.hostname, inClaude = /claudeusercontent\.com$|claude\.ai$/.test(host);

  // id, first and last day played, days played, sessions, seconds played (on this device)
  Object.assign(SAVE, { track: {} });
  const T = (D.track = { log: [], queue: [], sink: null, bb: null, loading: false, version: VERSION });
  const now = () => performance.now() / 1000;
  const P = () => SAVE.track;
  let t0 = now(), shown = now(), secs = 0, runs = 0, where = 'boot', errors = 0, ended = false;
  const day = (t) => { const d = new Date(t); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
  const since = (a, b) => Math.round((new Date(b.replace(/-/g, '/')) - new Date(a.replace(/-/g, '/'))) / 864e5);
  const clock = () => (D.now ? D.now() : Date.now());

  // every event goes through here: kept in T.log (the last 200), shown with ?stats=log, sent if allowed. Values are numbers,
  // or words of letters, digits, _ + and - (ByteBrew reads key=value;key=value, and wants no spaces, dots or colons)
  function send(name, props) {
    if (T.tap) T.tap(name, props || {});                // the dev add-on watches every event, even one that is not sent
    if (!SAVE.share || (D.dev && D.dev.on)) return;     // and a dev device sends none: its own testing is not how people play
    const p = {};
    for (const k in props || {}) {
      const v = props[k];
      if (v === undefined || v === null) continue;
      p[k] = typeof v === 'boolean' ? (v ? 1 : 0) : typeof v === 'number' ? Math.round(v * 100) / 100 : String(v).replace(/[^\w+-]/g, '_').slice(0, 60);
    }
    T.log.push({ e: name, p: p, at: Math.round((now() - t0) * 10) / 10 });
    if (T.log.length > 200) T.log.shift();
    if (LOG) console.info('[play stats]', name, JSON.stringify(p));
    if (T.sink) T.sink(name, p); else if (T.queue.length < 100) T.queue.push([name, p]);
  }
  T.send = send;

  // ByteBrew: loaded only when there are keys, the player allows it, and not inside a claude.ai preview
  function startByteBrew() {
    if (!KEYS.app || !KEYS.key || T.loading || T.bb || !SAVE.share || inClaude) return;
    if (D.dev && D.dev.on) return;                       // a dev device: ByteBrew would count its visit by itself, whatever is sent
    T.loading = true;
    const s = document.createElement('script');
    s.src = SDK; s.integrity = SDK_HASH; s.crossOrigin = 'anonymous'; s.async = true;
    s.onload = () => {
      const BB = (window.ByteBrewSDK && window.ByteBrewSDK.ByteBrew) || window.ByteBrew;
      try {
        // stats turned off once and on again: ByteBrew still has its own "off" cookie from then, and would not start
        if (/(^|;\s*)bb_tr_on=false/.test(document.cookie)) BB.restartTracking();
        BB.initializeByteBrew(KEYS.app, KEYS.key, VERSION);
      } catch (e) { T.loading = false; T.queue.length = 0; return; }
      T.bb = BB;
      whenReady(60);
    };
    s.onerror = () => { T.loading = false; T.queue.length = 0; };
    document.head.appendChild(s);
  }
  // ByteBrew starts with a call to its server, and drops events sent before the answer: they wait in T.queue till then
  function whenReady(tries) {
    const BB = T.bb;
    let ok = false;
    try { ok = BB.isByteBrewInitialized(); } catch (e) { /* not yet */ }
    if (ok) {
      T.loading = false;
      T.sink = (name, p) => { try { BB.newCustomEvent(name, p); } catch (e) { /* never stop the game */ } };
      return T.queue.splice(0).forEach((q) => T.sink(q[0], q[1]));
    }
    if (tries > 0) return void setTimeout(() => whenReady(tries - 1), 500);
    T.loading = false; T.queue.length = 0;               // no answer in 30 s (offline, or wrong keys): keep nothing
  }

  // ---------------------------------------------------------------- what is going on
  const device = () => {
    const touch = (navigator.maxTouchPoints || 0) > 0, short = Math.min(screen.width || 0, screen.height || 0);
    return !touch ? 'desktop' : short && short < 600 ? 'phone' : 'tablet';
  };
  const platform = () => (AD.env === 'crazygames' ? 'crazygames' : inClaude ? 'claude' : /^(localhost|127\.|\[?::1)/.test(host) ? 'local' : 'web');
  const lvAll = () => D.games.reduce((n, g) => n + S.level(g.id) - 1, 1);
  const gear = () => D.perks.worn().join('+') || 'none';
  const dayNo = () => (P().first ? since(P().first, day(clock())) : 0);
  const openIds = () => D.games.filter((g) => S.isOpen(g)).map((g) => g.id);
  let known = { open: [], own: [] }, run = null;
  // frames during a run, for its frames per second (slow phones show up here)
  let frames = 0;
  (function count() { frames++; requestAnimationFrame(count); })();

  D.on('boot', () => {
    const p = P(), today = day(clock()), fresh = !p.id;
    if (fresh) {
      const b = new Uint8Array(8);
      (window.crypto || {}).getRandomValues ? crypto.getRandomValues(b) : b.forEach((v, i) => { b[i] = Math.random() * 256; });
      Object.assign(p, { id: Array.from(b, (v) => v.toString(16).padStart(2, '0')).join(''), first: today, days: 0, sessions: 0, secs: 0 });
    }
    const away = p.last ? since(p.last, today) : 0;
    if (p.last !== today) p.days = (p.days || 0) + 1;
    p.last = today; p.sessions = (p.sessions || 0) + 1;
    S.save();
    known = { open: openIds(), own: SAVE.own.slice() };
    startByteBrew();
    send('session_start', { new: fresh, day: dayNo(), days: p.days, session: p.sessions, away: away, dev: device(),
      tall: D.tall, plat: platform(), lv: lvAll(), bread: SAVE.bread, sound: SAVE.sfx, music: SAVE.music, load_s: now() });
  });
  D.on('mode', (m) => { where = m; if (m !== 'play') send('screen', { name: m }); });
  D.on('overlay', (o) => { if (o === 'howto' || o === 'daily' || o === 'tiers') send('screen', { name: o }); });
  D.on('story', (e) => { where = 'story'; send('story', e); });
  D.on('lesson', (g) => send('lesson_done', { game: g, secs: Math.round(secs + now() - shown) }));
  D.on('run', (e) => {
    runs++;
    run = { game: e.game, frames: frames, t: now(), wins: S.num('race_wins') };
    send('run_start', { game: e.game, again: e.again, lv: S.level(e.game), gear: gear(), day: dayNo(), t: Math.round(now() - t0), diff: S.R.diff,
      dojo: SAVE.dojo, coach: SAVE.coach });
  });
  D.on('bank', (e) => {
    const R = S.R, g = e.game, lv = S.level(g), fps = run ? (frames - run.frames) / Math.max(0.1, now() - run.t) : 0;
    // end: what ended it (the obstacle, the move; ANALYTICS.md lists them), foe: in WRESTLE, the rival's style
    const over = e.how === 'over';
    send('run_end', { game: g, how: e.how, score: R.score, best: S.num(g + '_best'), new_best: e.best, secs: R.time,
      bread: R.bread, cont: R.continued, lv: lv, fps: Math.round(fps), mouse: !!D.ptr.mouse, diff: R.diff, skill: e.skill,
      end: over ? R.end : undefined, foe: over ? R.foe : undefined });
    if (lv > e.was) send('level_up', { game: g, lv: lv });
    if (g === 'race' && run && S.num('race_wins') > run.wins) {
      const key = D.dojos.winsKey(D.dojos.here());
      send('race_win', { first: S.num('race_wins') === 1, secs: R.time, dojo: SAVE.dojo, first_here: S.num(key) === 1, opened: R.opened ? R.opened.id : undefined });
    }
    openIds().filter((id) => known.open.indexOf(id) < 0).forEach((id) => send('unlock', { game: id, day: dayNo() }));
    SAVE.own.filter((id) => known.own.indexOf(id) < 0).forEach((id) => { const it = D.ITEMS.find((x) => x.id === id); if (it && it.need) send('earn', { item: id }); });
    known = { open: openIds(), own: SAVE.own.slice() };
    if (run) { run.frames = frames; run.t = now(); }    // a continued run counts on from here
  });
  D.on('ad', (e) => send('ad', e));
  D.on('dojo', (e) => send('dojo', { dojo: e.dojo, first: e.first, day: dayNo() }));      // he went to another dojo
  D.on('coach', (e) => send('coach', { coach: e.coach, dojo: SAVE.dojo }));               // he picked another coach
  D.on('shop', (e) => {
    send('shop', { item: e.item, act: e.buy ? 'buy' : e.ok ? 'wear' : 'cant', why: e.why, price: e.price, bread: SAVE.bread });
    if (e.buy) known.own = SAVE.own.slice();
  });
  D.on('perk', (e) => send('perk_save', { item: e.item }));
  D.on('goal', (e) => send('goal_done', e));
  D.on('goals_all', (e) => send('goals_all', e));
  D.on('gift', (e) => send('daily_bread', e));
  D.on('newday', (e) => send('new_day', e));
  D.on('setting', (e) => {
    if (e.key !== 'share') return send('setting', e);
    if (!e.on) {                                        // off: nothing more leaves the game, and ByteBrew stops as well
      T.queue.length = 0; T.sink = null;
      if (T.bb) try { T.bb.stopTracking(); } catch (x) { /* ignore */ }
      return;
    }
    if (T.bb) { try { T.bb.restartTracking(); } catch (x) { /* ignore */ } whenReady(60); }
    else startByteBrew();
    send('setting', e);
  });

  // time played, and the end of a session: the page hidden (a phone locked, a tab changed) or closed
  document.addEventListener('visibilitychange', () => {
    if (!S.G.started) return;
    if (document.hidden) {
      const s = now() - shown;
      secs += s; P().secs = Math.round((P().secs || 0) + s); S.save();
      if (!ended) { ended = true; send('session_end', { secs: Math.round(secs), runs: runs, last: where, total: P().secs }); }
    } else {
      shown = now();
      if (ended) { ended = false; send('session_back', { day: dayNo() }); }
    }
  });
  // errors in the game, so they can be fixed (at most five a session)
  window.addEventListener('error', (e) => {
    if (!S.G.started || ++errors > 5) return;
    send('error', { msg: String(e.message || '').slice(0, 60), at: String(e.filename || '').split('/').pop() + ':' + e.lineno, screen: where });
  });
})();

#!/usr/bin/env node
/* Duck Dunk Diving - checks what brings players back, and the play stats, in a headless browser: the daily goals and
   DAILY BREAD (with the clock moved on a day, then days, at a time), the gear that helps in each game, the difficulty
   picker and the skill it gives, the dojos a race win opens and their coaches, and the events the game records.

   node tools/meta_test.js [--sdk PATH]

   PATH: ByteBrewSDK.js from the npm package bytebrew-web-sdk@1.0.1 (npm pack bytebrew-web-sdk@1.0.1). With it, the
   game loads that real script (served from the copy, as from its CDN) and a stand-in for ByteBrew's server records what
   it is sent. Without it, that part is skipped.

   Serves the folder itself. Fails on any error in the page. Needs Playwright (require('playwright')). */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');

const ROOT = path.join(__dirname, '..');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const SDK_FILE = opt('sdk', null);
const SDK_URL = 'https://cdn.jsdelivr.net/npm/bytebrew-web-sdk@1.0.1/dist/ByteBrewSDK.js';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };
const DAY = 864e5;

function file(url) {                                      // a path under the folder, or null
  const f = path.join(ROOT, decodeURIComponent(new URL(url, 'http://x').pathname).replace(/^\/$/, '/index.html'));
  return f.startsWith(ROOT) && fs.existsSync(f) && fs.statSync(f).isFile() ? f : null;
}
function serve() {
  return new Promise((res) => {
    const srv = http.createServer((q, r) => {
      const f = file(q.url);
      if (!f) { r.writeHead(404); return r.end(); }
      r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
      fs.createReadStream(f).pipe(r);
    }).listen(0, () => res(srv));
  });
}

// ---------------------------------------------------------------- checks
let fails = 0;
function check(name, ok, info) {
  if (!ok) fails++;
  console.log((ok ? '  ok   ' : '  FAIL ') + name + (info !== undefined ? '  ' + (typeof info === 'string' ? info : JSON.stringify(info)) : ''));
}
const near = (a, b, tol) => Math.abs(a - b) <= (tol || 1e-6);

// a page with the game started. o: { w, h, keys, qs, host (serve the game from this https origin instead) }
async function open(browser, o) {
  o = o || {};
  const page = await browser.newPage({ viewport: { width: o.w || 1280, height: o.h || 720 } });
  const errors = [], logs = [], posts = [], cdn = [];
  page.on('pageerror', (e) => { if (!/meta test: a thrown error/.test(e.message)) errors.push('pageerror: ' + e.message); });
  page.on('console', (m) => {
    logs.push(m.type() + ': ' + m.text());
    if (m.type() === 'error' && !/crazygames|ERR_|Failed to load resource|meta test: a thrown error/i.test(m.text())) errors.push('console: ' + m.text());
  });
  await page.route(/crazygames/, (r) => r.abort());
  await page.route(/cdn\.jsdelivr\.net/, (r) => {
    cdn.push(r.request().url());
    if (!SDK_FILE || r.request().url() !== SDK_URL) return r.abort();
    r.fulfill({ status: 200, headers: { 'content-type': 'text/javascript', 'access-control-allow-origin': '*' }, body: fs.readFileSync(SDK_FILE) });
  });
  // a stand-in for ByteBrew's server: it records each call, and answers the first with a session key (in a header, as ByteBrew does)
  await page.route(/bytebrew\.io/, (r) => {
    const q = r.request();
    let b = {};
    try { b = JSON.parse(q.postData() || '{}'); } catch (e) { /* not JSON */ }
    posts.push({ url: q.url(), key: q.headers()['sdk-key'], body: b });
    r.fulfill({ status: 200, headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*',
      'access-control-expose-headers': 'session_key', session_key: 'TEST-SESSION' }, body: '{}' });
  });
  if (o.keys) await page.addInitScript((k) => { window.DDD_STATS_KEYS = k; }, o.keys);
  if (o.save) await page.addInitScript((sv) => { if (!sessionStorage.getItem('meta_test_saved')) { sessionStorage.setItem('meta_test_saved', 1); localStorage.setItem('ddd_save', JSON.stringify(sv)); } }, o.save);
  let base = 'http://127.0.0.1:' + PORT;
  if (o.host) {
    base = 'https://' + o.host;
    await page.route(base + '/**', (r) => {
      const f = file(r.request().url());
      if (!f) return r.fulfill({ status: 404, body: '' });
      r.fulfill({ status: 200, headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }, body: fs.readFileSync(f) });
    });
  }
  await page.goto(base + '/index.html' + (o.qs || ''));
  await page.waitForFunction(() => window.DDD && DDD.game && DDD.game.started, null, { timeout: 20000 });
  // in the page: the clock moved on (days), the game run on for sec seconds at once, an item picked in the shop
  await page.evaluate(() => {
    const now = Date.now.bind(Date);
    window.__days = 0;
    DDD.now = () => now() + window.__days * 864e5;
    window.__run = (sec) => DDD.debug.step(sec);
    window.__pick = (id) => {
      const shop = DDD.debug.pages.shop, it = DDD.ITEMS.find((x) => x.id === id);
      shop.tab = it.slot;
      for (shop.page = 0; shop.page < 12; shop.page++) {
        shop.layout();
        const b = shop.btns.find((x) => x.item && x.item.id === id);
        if (b) return b.on(b);
      }
      throw new Error('no card for ' + id);
    };
    window.__ev = (name) => DDD.track.log.filter((e) => e.e === name).map((e) => e.p);
  });
  return { page, errors, logs, posts, cdn };
}

// ---------------------------------------------------------------- 1. a new player: today's goals, and goals paid at the end of a run
async function goals(browser) {
  console.log('daily goals');
  const { page, errors } = await open(browser);
  const a = await page.evaluate(() => {
    const S = DDD.debug.SAVE, K = {};
    DDD.daily.KINDS.forEach((k) => { K[k.id] = k; });
    return { day: S.daily.day, today: DDD.daily.today(), days: S.stats.days || 0, id: S.track.id, overlay: DDD.game.overlay,
      goals: S.daily.goals.map((g) => ({ k: g.k, n: g.n, game: K[g.k].game || 'any', tier: K[g.k].tier })),
      events: DDD.track.log.map((e) => e.e), first: DDD.track.log[0] && DDD.track.log[0].p };
  });
  check('three goals for today', a.day === a.today && a.goals.length === 3, a.goals.map((g) => g.k + ' ' + g.n).join(', '));
  check('only from games that are open (a new player has DIVE)', a.goals.every((g) => g.game === 'dive' || g.game === 'any'));
  check('easiest first', a.goals.every((g, i) => !i || a.goals[i - 1].tier <= g.tier));
  check('one day played', a.days === 1);
  check('no DAILY panel before the story has been seen', a.overlay === null);
  check('an anonymous id: 16 random hex digits', /^[0-9a-f]{16}$/.test(a.id || ''), a.id);
  check('first events: session_start, new_day, screen', a.events.slice(0, 3).join() === 'session_start,new_day,screen', a.events);
  check('session_start says who and where', a.first && a.first.new === 1 && a.first.day === 0 && a.first.session === 1 && a.first.dev === 'desktop' &&
    a.first.plat === 'local' && a.first.tall === 0, a.first);

  // three goals of our own, two runs: the first does one, the second the other two and so all three
  const b = await page.evaluate(() => {
    const S = DDD.debug.SAVE, num = (id) => S.stats[id] || 0, R = DDD.debug.R;
    Object.assign(S.stats, { dive_best: 5 });
    Object.assign(S, { intro: true, told: { dive: true } });
    S.daily.goals = [{ k: 'runs', n: 2, base: num('runs'), got: 0, done: false }, { k: 'dunks', n: 3, base: num('dunks'), got: 0, done: false },
      { k: 'dive_score', n: 2, base: 0, got: 0, done: false }];
    S.daily.all = false;
    const out = {}, bread0 = S.bread;
    DDD.debug.startRun('dive');
    DDD.kit.stat('dunks', 3);
    R.score = 1;
    DDD.debug.gameOver();
    out.run1 = { news: R.news.slice(), bread: S.bread - bread0 - R.gift, done: S.daily.goals.map((g) => g.done), tip: DDD.debug.overlays.over.tip };
    const bread1 = S.bread;
    DDD.debug.G.overlay = null;
    DDD.debug.startRun();
    R.score = 2;
    DDD.debug.gameOver();
    out.run2 = { news: R.news.slice(), bread: S.bread - bread1 - R.gift, done: S.daily.goals.map((g) => g.done), all: S.daily.all, goals: S.stats.goals };
    DDD.debug.G.overlay = null;
    DDD.debug.setMode('home');
    S.daily.shown = DDD.daily.today();                     // (not the DAILY BREAD panel just now)
    __run(0.1);
    out.label = DDD.debug.pages.home.btns.find((x) => /^DAILY/.test(x.label)).label;
    out.ev = { goal: __ev('goal_done'), all: __ev('goals_all'), start: __ev('run_start'), end: __ev('run_end') };
    return out;
  });
  check('run 1: DUNK 3 TIMES done, +20, in the news', b.run1.bread === 20 && b.run1.news.indexOf('GOAL DONE! +20') >= 0 && b.run1.done.join() === 'false,true,false', b.run1);
  check('run 1: the game-over panel shows the next goal for this game', b.run1.tip === 'DAILY: SCORE 2 IN DIVE  1/2', b.run1.tip);
  check('run 2: PLAY 2 RUNS and SCORE 2 IN DIVE done, then all three: +20 +40 +50', b.run2.bread === 110 && b.run2.all && b.run2.goals === 3 &&
    b.run2.news.slice(0, 3).join(' | ') === 'ALL GOALS DONE! +50 | GOAL DONE! +40 | GOAL DONE! +20', b.run2);
  check('the home button counts them', b.label === 'DAILY 3/3', b.label);
  check('events: goal_done x3, goals_all x1', b.ev.goal.length === 3 && b.ev.all.length === 1 && b.ev.goal.every((g) => g.bread > 0 && g.goal), b.ev.goal);
  check('events: run_start (again: 0, then 1) and run_end', b.ev.start.map((e) => e.again).join() === '0,1' && b.ev.end.length === 2 &&
    b.ev.end.every((e) => e.game === 'dive' && e.how === 'over' && 'fps' in e && 'secs' in e && 'cont' in e), b.ev.end[1]);

  // the line on the game-over panel when the next game is still shut
  const tip = await page.evaluate(() => {
    const S = DDD.debug.SAVE;
    S.stats.dive_best = 1; delete S.stats.swim_best;
    DDD.debug.G.overlay = null;
    DDD.debug.startRun('dive');
    DDD.debug.R.score = 1;
    DDD.debug.gameOver();
    return DDD.debug.overlays.over.tip;
  });
  check('a shut game comes first on the game-over panel', tip === 'SWIM OPENS AT 3. BEST: 1', tip);
  await page.close();
  return errors;
}

// ---------------------------------------------------------------- 2. DAILY BREAD: a step a day, a missed day costs nothing, round again after seven
async function bread(browser) {
  console.log('DAILY BREAD');
  const { page, errors } = await open(browser, { w: 390, h: 844 });
  const r = await page.evaluate(() => {
    const S = DDD.debug.SAVE, G = DDD.debug.G, P = DDD.debug.overlays.daily, out = [];
    Object.assign(S, { intro: true, told: { dive: true } });
    const home = () => { G.overlay = null; DDD.debug.setMode('home'); __run(1); };
    const look = (what) => out.push({ what: what, overlay: G.overlay, labels: P.btns ? P.btns.map((b) => b.label) : [], gift: S.daily.gift, bread: S.bread, days: S.stats.days });
    home(); look('home, first time after the story');
    P.btns[0].on(); look('took it');
    home(); look('home again, same day');
    __days = 1; home(); look('next day');
    P.btns[1].on(); __run(3.5); look('x2 after the ad');
    __days = 4; home(); look('three days later');
    P.btns[0].on();
    S.daily.gift = 6; __days = 5; home(); look('day seven');
    P.btns[0].on(); look('took day seven');
    return { out: out, gifts: __ev('daily_bread'), ads: __ev('ad'), newdays: __ev('new_day').length, screens: __ev('screen').filter((s) => s.name === 'daily').length };
  });
  const o = r.out;
  check('opens by itself on the home screen, gift ready', o[0].overlay === 'daily' && o[0].labels.join() === 'TAKE 20,x2: 40', o[0]);
  check('TAKE: +20, then only OK', o[1].bread - o[0].bread === 20 && o[1].gift === 1 && o[1].labels.join() === 'OK', o[1]);
  check('not again the same day', o[2].overlay === null, o[2]);
  check('next day: 30, a new day counted', o[3].overlay === 'daily' && o[3].labels[0] === 'TAKE 30' && o[3].days === 2, o[3]);
  check('x2 (after a rewarded ad): +60', o[4].bread - o[3].bread === 60 && o[4].gift === 2, o[4]);
  check('three days missed: still the next step (40), no reset', o[5].labels[0] === 'TAKE 40' && o[5].gift === 2, o[5]);
  check('day seven: 120, then round to day one', o[6].labels[0] === 'TAKE 120' && o[7].gift === 0, o[7]);
  check('events: daily_bread x4 (the x2 one says so), ad gift ok', r.gifts.length === 4 && r.gifts[1].twice === 1 && r.gifts[1].bread === 60 &&
    r.ads.some((a) => a.kind === 'gift' && a.ok === 1), r.gifts);
  check('events: new_day for each new day, screen daily when it opens', r.newdays === 4 && r.screens === 4, { newdays: r.newdays, screens: r.screens });
  await page.close();
  return errors;
}

// ---------------------------------------------------------------- 3. gear that helps, game by game
async function gear(browser) {
  console.log('gear');
  const { page, errors } = await open(browser);
  await page.evaluate(() => {
    const S = DDD.debug.SAVE;
    Object.assign(S.stats, { dive_best: 30, swim_best: 30, bike_best: 30, wrestle_best: 30, race_wins: 1, runs: 20 });
    Object.assign(S, { intro: true, bread: 5000, own: DDD.ITEMS.map((it) => it.id) });
    DDD.games.forEach((g) => { S.told[g.id] = true; });
    S.told.race_end = true;
    window.__wear = (w) => { S.wear = Object.assign({ skin: 'yellow' }, w); };
    window.__fresh = (id) => { DDD.debug.G.overlay = null; DDD.debug.startRun(id); };
    DDD.daily.roll().goals.forEach((g) => { g.done = true; });    // (no goal bread in the sums below)
    S.daily.all = true;
  });
  const d = await page.evaluate(() => {
    const R = DDD.debug.R, out = {};
    const charge = () => {                                  // how fast the power bar fills, over a quarter of a second
      for (let i = 0; i < 80 && R.phase !== 'aim'; i++) __run(0.05);
      DDD.input('keydown');
      const p0 = R.power; __run(0.25); const p1 = R.power;
      DDD.input('keyup');
      return (p1 - p0) / 0.25;
    };
    __wear({}); __fresh('dive'); out.plain = { flaps: R.duck.flaps, ring: R.ring.sc, rate: charge() };
    __wear({ hat: 'propeller', back: 'cape' }); __fresh('dive'); out.geared = { flaps: R.duck.flaps, ring: R.ring.sc };
    __wear({ hat: 'headband' }); __fresh('dive'); out.headband = charge();
    __wear({ neck: 'medal' }); out.medal = DDD.perks.get('perfect');
    return out;
  });
  check('DIVE: 2 flaps plain, 3 with the PROPELLER', d.plain.flaps === 2 && d.geared.flaps === 3, d);
  check('DIVE: the CAPE makes the ring 15% bigger', near(d.geared.ring / d.plain.ring, 1.15, 1e-9), d.geared.ring / d.plain.ring);
  check('DIVE: the HEADBAND fills the power bar 18% slower', near(d.headband / d.plain.rate, 0.82, 0.01), d.headband / d.plain.rate);
  check('DIVE: the MEDAL widens a perfect by 30%', near(d.medal, 0.3), d.medal);

  const s = await page.evaluate(() => {
    const R = DDD.debug.R, G = DDD.debug.G, swim = DDD.games.find((g) => g.id === 'swim').test, out = {};
    const going = () => { DDD.input('keydown'); DDD.input('keyup'); for (let i = 0; i < 60 && !R.junk.some((o) => !o.passed && o.x > R.duck.x + 20); i++) __run(0.1); };
    const hitNext = () => {                                 // the next junk right on him
      const o = R.junk.find((q) => !q.passed && q.x > R.duck.x + 20);
      o.x = R.duck.x + 60; o.near = -1;
      __run(0.05);
    };
    __wear({}); __fresh('swim'); going();
    const o = R.junk.find((q) => !q.passed);
    o.x = R.duck.x + 120; o.lane = R.duck.y + 170;
    out.gap = swim.gapTo(o);
    __wear({ hat: 'swimcap' }); out.gapCap = swim.gapTo(o);
    __wear({ face: 'snorkel' }); __fresh('swim'); going();
    hitNext(); __run(1);
    out.first = { saved: !!(R.saved && R.saved.snorkel), overlay: G.overlay, phase: R.phase };
    going(); hitNext();
    for (let i = 0; i < 40 && G.overlay !== 'over'; i++) __run(0.25);
    out.second = { overlay: G.overlay };
    return out;
  });
  check('SWIM: the SWIM CAP makes him slimmer (more room past junk)', s.gapCap > s.gap, { gap: s.gap, cap: s.gapCap });
  check('SWIM: the SNORKEL takes the first bonk', s.first.saved && s.first.overlay === null, s.first);
  check('SWIM: but only once a run', s.second.overlay === 'over', s.second);

  const b = await page.evaluate(() => {
    const R = DDD.debug.R, G = DDD.debug.G, out = {};
    // pedal to the edge of a roof, then come down tipped right over (1.4 rad backwards): a bad landing
    const badLanding = () => {
      let held = false;
      for (let i = 0; i < 900; i++) {
        const k = R.bike;
        if (G.overlay === 'over' || R.duck) return 'wiped';
        if (R.phase === 'ready') { DDD.input('keydown'); DDD.input('keyup'); }
        else if (k.on && !held) { DDD.input('keydown'); held = true; }
        else if (!k.on && held) { DDD.input('keyup'); held = false; }
        if (!k.on && k.vy < 0 && k.air > 0.05) { k.rot = 1.4; k.w = 0; }
        const was = !!(R.saved && R.saved.helmet);
        __run(1 / 60);
        if (!was && R.saved && R.saved.helmet) return 'saved';
      }
      return 'nothing';
    };
    __wear({ hat: 'helmet' }); __fresh('bike');
    out.first = badLanding();
    __run(0.5);
    out.after = { overlay: G.overlay, on: !!R.bike.on };
    out.second = badLanding();
    for (let i = 0; i < 40 && G.overlay !== 'over'; i++) __run(0.25);
    out.over = G.overlay;
    __wear({ back: 'rocket' }); out.push = DDD.perks.get('push');
    return out;
  });
  check('BIKE: the HELMET saves a bad landing', b.first === 'saved' && b.after.overlay === null && b.after.on, b);
  check('BIKE: but only once a run', b.second === 'wiped' && b.over === 'over', b);
  check('BIKE: the ROCKET pedals 25% harder', near(b.push, 0.25), b.push);

  const w = await page.evaluate(() => {
    const T = DDD.games.find((g) => g.id === 'wrestle').test.T, S = DDD.games.find((g) => g.id === 'race').test.S, out = {};
    __wear({}); out.stun = T.stun(0); __fresh('race'); out.robo = S.robo.slice();
    __wear({ face: 'mask', hat: 'laurel' }); out.stunMask = T.stun(0); __fresh('race'); out.roboLaurel = S.robo.slice();
    return out;
  });
  check('WRESTLE: the MASK keeps rivals dizzy 25% longer', near(w.stunMask / w.stun, 1.25, 1e-9), w);
  check('RACE: the LAUREL slows Robo-Duck by 5%', w.robo.every((t, i) => near(w.roboLaurel[i] / t, 1.05, 1e-9)), w);

  const m = await page.evaluate(() => {
    const R = DDD.debug.R, S = DDD.debug.SAVE, G = DDD.debug.G, out = {};
    __wear({ hat: 'crown', face: 'shades', neck: 'bowtie' }); out.bonus = DDD.perks.get('bread');
    __fresh('dive');
    let b0 = S.bread;
    DDD.kit.addBread(10); DDD.debug.gameOver();
    out.first = { news: R.news.slice(), got: S.bread - b0 - R.gift, run: R.bread };
    DDD.debug.overlays.over.btns.find((x) => x.label === 'CONTINUE').on();
    __run(3.5);
    out.continued = R.continued && G.overlay === null;
    b0 = S.bread;
    DDD.kit.addBread(4); DDD.debug.gameOver();
    out.second = { news: R.news.slice(), got: S.bread - b0 - R.gift, run: R.bread };
    out.skins = DDD.ITEMS.filter((it) => it.slot === 'skin' && DDD.PERKS[it.id]).length;
    out.perkEvents = __ev('perk_save').map((e) => e.item);
    out.gear = __ev('run_start').map((e) => e.gear);
    return out;
  });
  check('BREAD: CROWN + SHADES + BOW TIE: +50%', near(m.bonus, 0.5), m.bonus);
  check('BREAD: 10 found, +5 more, in the news', m.first.got === 15 && m.first.run === 15 && m.first.news.indexOf('GEAR BONUS +5') >= 0, m.first);
  check('BREAD: after CONTINUE only the new bread counts (4: +2)', m.continued && m.second.got === 6 && m.second.run === 21 && m.second.news.indexOf('GEAR BONUS +2') >= 0, m.second);
  check('ducks (skins) stay just for looks', m.skins === 0);
  check('events: perk_save for the snorkel and the helmet', m.perkEvents.join() === 'snorkel,helmet', m.perkEvents);
  check('events: run_start says what he wore', m.gear.indexOf('crown+shades+bowtie') >= 0 && m.gear.indexOf('propeller+cape') >= 0, m.gear);
  await page.close();
  return errors;
}

// ---------------------------------------------------------------- 4. play stats: the shop, the switch in SETTINGS, the end of a session, errors
async function stats(browser) {
  console.log('play stats');
  const { page, errors, logs } = await open(browser, { qs: '?stats=log' });
  const r = await page.evaluate(() => {
    const S = DDD.debug.SAVE, out = {};
    Object.assign(S, { intro: true, bread: 100 });
    DDD.debug.setMode('shop');
    __pick('party');                                        // buy
    __pick('pirate');                                       // too dear
    __pick('headband');                                     // not earned yet
    __pick('white');                                        // buy a duck (and so wear it)
    __pick('yellow');                                       // the first duck again: wear
    __pick('party');                                        // worn already: nothing
    out.shop = __ev('shop');
    DDD.debug.setMode('settings');
    const n0 = DDD.track.log.length;
    DDD.debug.pages.settings.btns[3].on();                  // PLAY STATS off
    out.off = S.share;
    DDD.debug.startRun('dive'); DDD.debug.gameOver(); DDD.debug.G.overlay = null; DDD.debug.setMode('settings');
    out.sentWhileOff = DDD.track.log.length - n0;
    DDD.debug.pages.settings.btns[3].on();                  // on again
    out.on = S.share;
    out.setting = DDD.track.log.slice(-1)[0];
    DDD.debug.pages.settings.btns[0].on(); DDD.debug.pages.settings.btns[0].on();   // sound off and on
    out.sound = __ev('setting').filter((e) => e.key === 'sfx').map((e) => e.on);
    return out;
  });
  const sh = r.shop.map((e) => e.item + ':' + e.act + (e.why ? ':' + e.why : ''));
  check('shop events: buy, cant (bread), cant (need), wear, and none for what is worn', sh.join() === 'party:buy,pirate:cant:bread,headband:cant:need,white:buy,yellow:wear', sh);
  check('PLAY STATS off: nothing recorded or sent, not even a run', r.off === false && r.sentWhileOff === 0, r.sentWhileOff);
  check('PLAY STATS on again: says so first', r.on === true && r.setting.e === 'setting' && r.setting.p.key === 'share' && r.setting.p.on === 1, r.setting);
  check('other settings are recorded', r.sound.join() === '0,1', r.sound);
  // the page hidden (a phone locked, another tab) and back
  const v = await page.evaluate(async () => {
    const hide = (h) => { Object.defineProperty(document, 'hidden', { value: h, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); };
    const secs0 = DDD.debug.SAVE.track.secs || 0;
    await new Promise((res) => setTimeout(res, 1200));
    hide(true); hide(true);
    const end = __ev('session_end');
    hide(false);
    setTimeout(() => { throw new Error('meta test: a thrown error'); });
    await new Promise((res) => setTimeout(res, 200));
    return { end: end, back: __ev('session_back'), secs: DDD.debug.SAVE.track.secs - secs0, err: __ev('error') };
  });
  check('session_end once when hidden, with time and runs', v.end.length === 1 && v.end[0].secs >= 1 && v.end[0].runs === 1 && v.end[0].last === 'settings', v.end);
  check('time played kept in the save', v.secs >= 1, v.secs);
  check('session_back when shown again', v.back.length === 1);
  check('errors in the page are recorded (what, where, on which screen), in plain words', v.err.length === 1 && v.err[0].msg === 'Uncaught_Error__meta_test__a_thrown_error' &&
    /_\d+$/.test(v.err[0].at) && v.err[0].screen === 'settings', v.err);
  check('?stats=log prints each event to the console', logs.some((l) => /^info: \[play stats\] session_start \{/.test(l)) && logs.some((l) => /\[play stats\] shop/.test(l)));
  await page.close();
  return errors;
}

// ---------------------------------------------------------------- 4b. the bike: GO and HOP, and what keeps it fair
async function bike(browser) {
  console.log('bike');
  const { page, errors } = await open(browser);
  await page.evaluate(() => {
    const S = DDD.debug.SAVE;
    Object.assign(S.stats, { dive_best: 30, swim_best: 30, bike_best: 30 });
    S.intro = true;
    DDD.games.forEach((g) => { S.told[g.id] = true; });
    S.told.race_end = true;
  });
  const r = await page.evaluate(() => {
    const D = DDD, R = D.debug.R, M = D.A.meta.bike, out = {};
    const fresh = () => { D.input('keyup', 'Space'); D.debug.G.overlay = null; D.debug.startRun('bike', 0); return R.bike; };
    const run = (sec, until) => { for (let t = 0; t < sec; t += 1 / 60) { D.debug.step(1 / 60); if (until && until()) return true; } return false; };
    const tap = () => { D.input('keydown', 'ArrowUp'); D.input('keyup', 'ArrowUp'); };
    // GO held: he pedals up to speed. Let go: he rolls to a stop
    let b = fresh();
    D.input('keydown', 'Space'); run(1.5); out.go = Math.round(b.v);
    D.input('keyup', 'Space'); run(3); out.stop = Math.round(b.v);
    // one finger on GO (the left half), a second on HOP (the right half): he hops, and lifting the second finger keeps GO held
    b = fresh();
    D.input('down', 120, D.H - 120, 1); run(0.8);
    D.input('down2', D.W - 120, D.H - 120, 2); const fingerHop = !b.on; D.input('up2', D.W - 120, D.H - 120, 2);
    run(1.5, () => !!b.on); let v0 = b.v; run(0.5);
    out.fingers = { hop: fingerHop, v0: Math.round(v0), v1: Math.round(b.v) };
    D.input('up', 120, D.H - 120, 1);
    // the same with keys: SPACE held, UP tapped
    b = fresh();
    D.input('keydown', 'Space'); run(0.8); tap(); const keyHop = !b.on, left = b.launch;
    run(1.5, () => !!b.on); v0 = b.v; run(0.5);
    out.keys = { hop: keyHop, left: Math.round(left), v0: Math.round(v0), v1: Math.round(b.v) };
    // a tap on the ramp: he hops off its top, not there and then
    b = fresh();
    const r0 = R.roofs[0], [len, high] = M.ramps[r0.ramp];
    D.input('keydown', 'Space');
    run(20, () => b.mid > r0.x1 - len + 40); tap(); out.ramp = { waits: b.lip && !!b.on };
    run(2, () => !b.on);
    out.ramp.top = b.since < 0.05 && b.vy > b.launch * Math.sin(Math.atan2(high, len)) + 200;
    // just before the low ramp (a hop there would sail over its top): a tap waits for the top too, and the big air comes
    // down on the next roof
    b = fresh();
    D.input('keydown', 'Space');
    run(20, () => b.mid > r0.x1 - len - 0.9 * b.v + len + 60);
    const before = Math.round(r0.x1 - len - b.mid); tap(); out.low = { before: before, waits: b.lip && !!b.on };
    run(2, () => !b.on); out.low.top = b.since < 0.05;
    run(3, () => !!b.on || R.phase !== 'ride'); out.low.next = R.phase === 'ride' && R.at === 1;
    // coming down level onto a steep ramp is a clean landing, and keeps all his speed
    b = fresh();
    const r2 = R.roofs.find((o) => o.i === 2), [len2, high2] = M.ramps[r2.ramp], rx = r2.x1 - 120, a2 = Math.atan2(high2, len2);
    Object.assign(b, { on: null, x: rx, y: r2.y + high2 * (1 - 120 / len2) + 34 / Math.cos(a2) + 41 + 25, vx: 600, vy: -300, rot: 0, w: 0, flip: 0,
      air: 0.5, since: 9, launch: 600, lip: false, ramp: false, landed: 9, buffer: false });
    R.at = 1; R.phase = 'ride';
    run(1, () => !!b.on || R.phase !== 'ride');
    out.onRamp = { ramp: r2.ramp, ok: R.phase === 'ride' && b.on === r2, v: Math.round(b.v) };
    // he leaves the top without a hop: a tap just after still hops him (a hair late is not a flip)
    b = fresh();
    D.input('keydown', 'Space'); run(20, () => !b.on); run(0.08);
    let vy = b.vy; tap();
    out.late = { flip: b.flip, hop: b.since < 0.05, up: Math.round(b.vy - vy) };
    // a tap with too little air left to go round: no flip; he hops as soon as he lands
    b = fresh();
    D.input('keydown', 'Space'); run(20, () => !b.on);
    const r1 = R.roofs[1];
    run(3, () => b.vy < 0 && b.y - 75 - r1.y < 60);
    tap(); out.tooLate = { flip: b.flip, waits: b.buffer };
    run(2, () => R.at === 1 || R.phase !== 'ride');
    out.tooLate.hop = R.phase === 'ride' && !b.on && b.since < 0.05;
    // with air to spare (a hop off the ramp's top), a tap flips him; he comes down on his wheels and the flip counts
    b = fresh();
    D.input('keydown', 'Space'); run(20, () => b.mid > r0.x1 - len + 40); tap(); run(2, () => !b.on); run(0.3);
    const score = R.score; tap(); out.flip = { turning: b.flip > 0 };
    run(3, () => !!b.on || R.phase !== 'ride');
    Object.assign(out.flip, { ok: R.phase === 'ride' && !!b.on, points: R.score - score });
    // a second tap while he turns stacks one more flip, with no air to spare: that one is his own risk
    b = fresh();
    D.input('keydown', 'Space'); run(1.5); tap(); run(0.3); tap(); const one = b.flip; run(0.1); tap();
    out.greedy = { one: +one.toFixed(2), two: +b.flip.toFixed(2) };
    run(3, () => R.phase !== 'ride'); out.greedy.end = R.end;
    // a box ridden into costs him speed; one he comes down on squashes and costs nothing
    b = fresh();
    D.input('keydown', 'Space'); run(1.5);
    R.roofs[0].boxes.push({ x: b.x + 300, name: 'box', hit: false });
    v0 = b.v; run(1.5, () => R.roofs[0].boxes[0].hit);
    out.smash = { v0: Math.round(v0), v1: Math.round(b.v), slowed: R.slowed };
    b = fresh();
    D.input('keydown', 'Space'); run(20, () => !b.on);
    const r1b = R.roofs[1];
    run(3, () => b.vy < 0 && b.y - 75 - r1b.y < 70);
    r1b.boxes.push({ x: b.x + 30 + b.vx * 0.06, name: 'box', hit: false });
    run(1, () => r1b.boxes[0].hit); run(0.05);
    out.soft = { hit: r1b.boxes[0].hit, slowed: R.slowed, v: Math.round(b.on ? b.v : b.vx), left: Math.round(b.launch) };
    // too slow for the gap ahead: the coach says so (an arrow points at the ramp)
    b = fresh();
    D.input('keydown', 'Space'); run(1); D.input('keyup', 'Space');
    run(20, () => b.mid > r0.x1 - 700 || b.v < 1);
    out.slow = { said: !!(R.told.slow || R.told.slow_go), v: Math.round(b.v) };
    D.input('keyup', 'Space');
    return out;
  });
  check('BIKE: GO held pedals him up to speed; let go, he rolls to a stop', r.go > 250 && r.stop === 0, { go: r.go, stop: r.stop });
  check('BIKE: two fingers: GO held, HOP tapped hops him, and GO stays held', r.fingers.hop && r.fingers.v1 > r.fingers.v0 + 50, r.fingers);
  check('BIKE: keys: SPACE held, UP tapped hops him, and SPACE stays held', r.keys.hop && r.keys.v1 > r.keys.v0 + 50, r.keys);
  check('BIKE: a hop on a roof comes down with all its speed', r.keys.v0 >= r.keys.left - 1, r.keys);
  check('BIKE: HOP on a ramp waits, and hops him off its top (big air)', r.ramp.waits && r.ramp.top, r.ramp);
  check('BIKE: HOP just before the low ramp waits for its top too, and the big air lands on the next roof', r.low.before > 0 && r.low.waits && r.low.top && r.low.next, r.low);
  check('BIKE: coming down level onto a steep ramp is clean, and keeps his speed', r.onRamp.ramp > 0 && r.onRamp.ok && r.onRamp.v >= 590, r.onRamp);
  check('BIKE: a tap just after he leaves the top hops him, not flips', r.late.flip === 0 && r.late.hop && near(r.late.up, 260, 15), r.late);
  check('BIKE: a tap too late to go round: no flip, a hop as he lands', r.tooLate.flip === 0 && r.tooLate.waits && r.tooLate.hop, r.tooLate);
  check('BIKE: with air to spare a tap flips him, he lands, and the flip counts (+1 roof, +2 flip)', r.flip.turning && r.flip.ok && r.flip.points === 3, r.flip);
  check('BIKE: a second tap while he turns stacks a flip, at his own risk (a short hop: he lands on his head)', r.greedy.one > 5 && r.greedy.two > r.greedy.one && r.greedy.end === 'landing', r.greedy);
  check('BIKE: riding into a box costs speed', r.smash.v1 < r.smash.v0 * 0.6 && r.smash.slowed === 'box', r.smash);
  check('BIKE: coming down on a box squashes it and costs nothing', r.soft.hit && !r.soft.slowed && r.soft.v >= r.soft.left * 0.85, r.soft);
  check('BIKE: too slow for the gap: the coach says to hold GO or hop on the ramp', r.slow.said, r.slow);
  await page.close();
  return errors;
}

// ---------------------------------------------------------------- 5. difficulty: the picker, the levels that open it, the skill it gives, what ends a run
async function tiers(browser) {
  console.log('difficulty');
  const { page, errors } = await open(browser, { qs: '?stats=log' });
  const r = await page.evaluate(() => {
    const D = DDD, S = D.debug.SAVE, P = D.debug.overlays.tiers, pts = (lv) => 5 * lv * (lv - 1), out = {};
    Object.assign(S.stats, { dive_best: 9, swim_best: 12, bike_best: 6, wrestle_best: 4, race_best: 20, runs: 9,
      dive_pts: pts(9) - 10, swim_pts: pts(4), bike_pts: pts(2) + 4, wrestle_pts: 0, race_pts: pts(8) });
    Object.assign(S, { intro: true, told: { dive: true, swim: true, bike: true, race: true } });
    const card = (id) => {                                  // its card on the training page
      D.debug.G.overlay = null; D.debug.setMode('train');
      D.debug.pages.train.btns.find((b) => b.item && b.item.id === id).on(); D.debug.step(0.2);
    };
    card('bike');                                           // LV 2: NORMAL and HARD open
    out.picker = { ov: D.game.overlay, rows: P.btns.length };
    P.btns[2].on(); D.debug.step(0.1);
    out.shut = { ov: D.game.overlay, mode: D.game.mode, toast: D.game.toast && D.game.toast.text };
    card('wrestle');                                        // not learned yet: its lesson starts at once
    out.lesson = { mode: D.game.mode, ov: D.game.overlay, diff: D.debug.R.diff };
    S.told.wrestle = true;
    card('dive'); P.btns[2].on(); D.debug.step(0.2);         // EXPERT, at LV 8
    const R = D.debug.R, p0 = S.stats.dive_pts;
    out.expert = { mode: D.game.mode, diff: R.diff, saved: S.diff.dive, say: D.debug.coach.say };
    R.score = 7; D.debug.gameOver(); D.debug.step(2.5);      // the panel counts the skill up
    out.gain = { pts: S.stats.dive_pts - p0, skill: R.skill, news: R.news.slice() };
    D.debug.G.overlay = null; D.debug.startRun();            // AGAIN
    out.again = D.debug.R.diff;
    S.stats.bike_pts = 58; D.debug.G.overlay = null;         // BIKE LV 3, 3 points on HARD: LV 4 opens EXPERT
    D.debug.startRun('bike', 1); D.debug.R.score = 3; D.debug.gameOver();
    out.opens = { news: D.debug.R.news.slice(), pts: S.stats.bike_pts };
    S.diff.wrestle = 4; D.debug.G.overlay = null; D.debug.startRun('wrestle');   // saved above its level: the highest open one
    out.capped = D.debug.R.diff;
    const robo = (t) => { D.debug.G.overlay = null; D.debug.startRun('race', t); return D.games.find((g) => g.id === 'race').test.S.robo.slice(); };
    out.robo = [robo(0), robo(4)];
    // what ended a run, from a run nobody plays well
    const run = (id, t, play, secs) => {
      D.debug.G.overlay = null; D.debug.startRun(id, t);
      for (let i = 0; i < secs * 10 && D.game.overlay !== 'over'; i++) { play(i); D.debug.step(0.1); }
      return D.game.overlay === 'over' ? __ev('run_end').slice(-1)[0] : 'still going';
    };
    out.swim = run('swim', 4, (i) => { if (!i) { D.input('keydown'); D.input('keyup'); } }, 60);
    const had = D.debug.SAVE.stats.bike_pts;
    D.debug.SAVE.stats.bike_pts = 5 * 8 * 7;                 // LV 8: LEGEND open
    // holds GO and taps HOP every half second, whatever is coming: a hop into a gap, or a flip that comes down crooked
    out.bike = run('bike', 4, (i) => { if (!i) D.input('keydown'); else if (i % 5 === 0) { D.input('keydown', 'ArrowUp'); D.input('keyup', 'ArrowUp'); } }, 180);
    D.debug.SAVE.stats.bike_pts = had;
    out.dive = run('dive', 2, (i) => { if (i === 8) D.input('keydown'); if (i === 9) D.input('keyup'); }, 20);
    out.wrestle = run('wrestle', 0, (i) => { if (!i) D.input('keydown'); }, 90);
    D.input('keyup');
    // dropped straight down onto the beach ball, with no wind: he must not bounce on it for ever
    D.debug.G.overlay = null; D.debug.startRun('dive', 0); D.debug.step(0.6);
    D.input('keydown'); D.debug.step(0.3); D.input('keyup'); D.debug.step(1 / 60);
    const R2 = D.debug.R, duck = R2.duck;
    Object.assign(R2, { wind: 0, ball: { x: 600, sq: 0, ph: 0 }, gulls: [], hoop: null, gold: null });
    Object.assign(duck, { x: 600, y: 300, vx: 0, vy: -200 });
    let t = 0;
    for (; t < 20 && R2.phase === 'fly'; t += 0.1) D.debug.step(0.1);
    out.ball = { phase: R2.phase, secs: +t.toFixed(1), bounces: R2.ball.n, end: R2.end };
    out.start = __ev('run_start').filter((e) => e.game === 'dive')[0];
    out.end = __ev('run_end').filter((e) => e.game === 'dive')[0];
    out.screens = __ev('screen').map((e) => e.name);
    return out;
  });
  check('a learned game opens the picker: five difficulties and BACK', r.picker.ov === 'tiers' && r.picker.rows === 6, r.picker);
  check('a shut difficulty says the level it opens at, and starts nothing', r.shut.ov === 'tiers' && r.shut.mode === 'train' && r.shut.toast === 'REACH LV 4 IN BIKE', r.shut);
  check('a game not learned yet starts its lesson at once, on NORMAL', r.lesson.mode === 'play' && !r.lesson.ov && r.lesson.diff === 0, r.lesson);
  check('EXPERT picked, kept in the save, and the coach says what it is worth', r.expert.mode === 'play' && r.expert.diff === 2 && r.expert.saved === 2 &&
    r.expert.say.indexOf('EXPERT: x3 SKILL!|') === 0, r.expert);
  check('7 points on EXPERT train 21, and LV 8 to 9 is news', r.gain.pts === 21 && r.gain.skill === 21 && r.gain.news.indexOf('LEVEL UP!') >= 0, r.gain);
  check('AGAIN keeps the difficulty', r.again === 2, r.again);
  check('a difficulty that opens is news', r.opens.news.indexOf('EXPERT UNLOCKED!') >= 0 && r.opens.pts === 64, r.opens);
  check('a saved difficulty above the level plays the highest open one', r.capped === 0, r.capped);
  check('RACE on LEGEND: Robo-Duck 16% faster', r.robo[1].every((t, i) => near(t, r.robo[0][i] * 0.84, 1e-9)), r.robo);
  const ended = (e, list) => e !== 'still going' && list.indexOf(e.end) >= 0;
  check('swim: run_end says which junk ended it (LEGEND asked for at LV 4: EXPERT played)', ended(r.swim, ['crate', 'pipe', 'tyre', 'bag', 'fish', 'jelly', 'anchor']) && r.swim.diff === 2, r.swim);
  check('bike: a gap, a box, a tire or a landing', ended(r.bike, ['gap', 'noramp', 'box', 'tire', 'landing']) && r.bike.diff === 4, r.bike);
  check('dive: short, long, the rim, a gull or the ball', ended(r.dive, ['short', 'long', 'rim', 'gull', 'ball']), r.dive);
  check('wrestle: his move, and his style', ended(r.wrestle, ['lean', 'charge', 'double', 'slam', 'grab', 'trick', 'bounce']) && r.wrestle.foe === 'plain', r.wrestle);
  check('dive: the beach ball bounces him on, three times at most, never for ever', r.ball.phase !== 'fly' && r.ball.bounces >= 1 && r.ball.bounces <= 3, r.ball);
  check('run_start and run_end say the difficulty and the skill', r.start.diff === 2 && r.end.diff === 2 && r.end.skill === 21 && !('end' in r.end), [r.start, r.end]);
  check('screen: tiers', r.screens.indexOf('tiers') >= 0, r.screens);
  await page.close();
  return errors;
}

// ---------------------------------------------------------------- 6. dojos: a race win opens the next dojo and its coach
async function dojos(browser) {
  console.log('dojos');
  // a save from before the dojos: two wins against Robo-Duck
  const { page, errors } = await open(browser, { qs: '?stats=log', save: { v: 2, intro: true, bread: 0, stats: { race_wins: 2, runs: 5, bike_best: 6, race_best: 3 },
    told: { dive: true, swim: true, bike: true, race: true, race_end: true }, own: [], wear: {}, diff: {} } });
  const r = await page.evaluate(() => {
    const D = DDD, S = D.debug.SAVE, DJ = D.dojos, G = D.debug.G, out = {}, race = D.games.find((g) => g.id === 'race');
    const toast = () => D.game.toast && D.game.toast.text;
    const by = (P, id) => { P.layout(); return P.btns.find((b) => b.item && b.item.id === id); };
    const dojo = (id) => DJ.DOJOS.find((d) => d.id === id);
    out.migrated = { old: S.stats.race_wins_old, dojo: S.dojo, coach: S.coach, harbor: DJ.isOpen(dojo('harbor')), news: [DJ.news('dojo'), DJ.news('coach')] };
    S.stats.race_pts = 280;                                   // RACE LV 8: LEGEND open
    // from the start: only the old dojo
    S.stats.race_wins = S.stats.race_wins_old = 0;
    S.told = { dive: true, swim: true, bike: true, race: true, race_end: true, dojo_old: true, coach_old: true };
    D.debug.setMode('dojos'); by(D.debug.pages.dojos, 'harbor').on(); D.debug.step(0.1);
    out.shutDojo = { mode: D.game.mode, dojo: S.dojo, toast: toast(), news: DJ.news('dojo') };
    D.debug.setMode('coaches'); by(D.debug.pages.coaches, 'captain').on(); D.debug.step(0.1);
    out.shutCoach = { coach: S.coach, toast: toast() };
    // a race won at the old dojo opens the harbor and its coach
    const win = (tier) => {
      G.overlay = null; D.debug.startRun('race', tier || 0);
      const RS = race.test.S, start = { rival: RS.rival.name, extras: D.debug.R.extras, robo: RS.robo.slice(), legTier: D.debug.R.legTier,
        how: race.how[0][1], over: race.over };
      RS.clock = 1; race.test.finish(); D.debug.step(3);
      const R = D.debug.R;
      return Object.assign(start, { ov: G.overlay, won: RS.won, opened: R.opened ? R.opened.id : null, news: R.news.slice(), bread: R.bread,
        btn: G.overlay === 'over' ? D.debug.overlays.over.btns.map((b) => b.label).filter((l) => /^TO /.test(l)) : null });
    };
    out.first = win();
    out.firstStats = { old: S.stats.race_wins_old, all: S.stats.race_wins, newsDojo: DJ.news('dojo'), newsCoach: DJ.news('coach') };
    G.sessionRuns = 0;                                        // no break ad in the way
    D.debug.overlays.over.btns.find((b) => b.label === 'TO HARBOR DOJO').on(); D.debug.step(0.5);
    out.went = { mode: D.game.mode, ov: G.overlay, dojo: S.dojo, coach: S.coach, look: D.world.look.id, sun: D.world.look.sun, toast: toast(),
      newsDojo: DJ.news('dojo'), sprite: DJ.sprite('old_sit'), frame: !!D.A.frames[DJ.sprite('old_sit')], line: DJ.line() };
    D.debug.setMode('coaches');
    out.seen = DJ.news('coach');
    // the captain says who he is once, and trains SWIM 50% faster (not DIVE)
    const run = (id, score) => {
      G.overlay = null; D.debug.startRun(id, 0);
      const say = D.debug.coach.say, p0 = S.stats[id + '_pts'] || 0;
      D.debug.R.score = score; D.debug.gameOver(); D.debug.step(2.5);
      return { say: say, pts: (S.stats[id + '_pts'] || 0) - p0, k: D.debug.R.coachK };
    };
    out.swim1 = run('swim', 4);
    out.swim2 = run('swim', 4);
    out.dive = run('dive', 4);
    // the coaches page: the old duck again, El Grande not yet
    G.overlay = null;
    D.debug.setMode('coaches'); by(D.debug.pages.coaches, 'old').on(); D.debug.step(0.1);
    out.pickOld = { coach: S.coach, toast: toast(), line: DJ.line() };
    by(D.debug.pages.coaches, 'grande').on(); D.debug.step(0.1);
    out.pickGrande = { coach: S.coach, toast: toast() };
    out.swimOld = run('swim', 4);
    // the harbor's race: Pink Panic, 4% faster than Robo-Duck, with the lessons' traps, the swim and the bike on HARD
    out.harbor = win();
    out.harborStats = { harbor: S.stats.race_wins_harbor, all: S.stats.race_wins };
    // back to the old dojo: its race again, a second win there opens nothing new
    G.overlay = null;
    D.debug.setMode('dojos'); by(D.debug.pages.dojos, 'old').on(); D.debug.step(0.1);
    out.back = { mode: D.game.mode, dojo: S.dojo, coach: S.coach, look: D.world.look.id, toast: toast() };
    out.again = win(4);
    // the neon and the golden dojo: the last opens nothing
    S.stats.race_wins_neon = 1;
    G.overlay = null; DJ.travel(dojo('gold'));
    out.gold = { dojo: S.dojo, coach: S.coach, look: D.world.look.id, sprite: DJ.sprite('old_cheer'), frame: !!D.A.frames[DJ.sprite('old_cheer')] };
    out.goldRace = win();
    out.ev = { dojo: __ev('dojo'), coach: __ev('coach'), win: __ev('race_win'), start: __ev('run_start').slice(-1)[0] };
    return out;
  });
  check('an old save: its race wins were won at the old dojo, so the harbor is open, and new', r.migrated.old === 2 && r.migrated.dojo === 'old' &&
    r.migrated.coach === 'old' && r.migrated.harbor && r.migrated.news[0] && r.migrated.news[1], r.migrated);
  check('a shut dojo says which race opens it, and goes nowhere', r.shutDojo.mode === 'dojos' && r.shutDojo.dojo === 'old' &&
    r.shutDojo.toast === 'WIN THE OLD DOJO\'S RACE' && !r.shutDojo.news, r.shutDojo);
  check('a coach not met yet says where to meet him', r.shutCoach.coach === 'old' && r.shutCoach.toast === 'WIN THE OLD DOJO\'S RACE', r.shutCoach);
  const R0 = r.first.robo;
  check('the old dojo races Robo-Duck as before: his times, no traps', r.first.rival === 'ROBO-DUCK' && !r.first.extras && R0[0] === 21 && R0[1] === 17 && R0[2] === 6 &&
    r.first.how === 'BEAT ROBO-DUCK\'S TIME', r.first);
  check('the first win there opens the harbor: news, a button to go, 25 bread', r.first.won && r.first.ov === 'over' && r.first.opened === 'harbor' &&
    r.first.news.indexOf('NEW DOJO: HARBOR DOJO!') >= 0 && r.first.news.indexOf('NEW COACH: CAPTAIN!') >= 0 && r.first.btn[0] === 'TO HARBOR DOJO' && r.first.bread >= 25, r.first);
  check('the win counts at the old dojo and in all', r.firstStats.old === 1 && r.firstStats.all === 1 && r.firstStats.newsDojo && r.firstStats.newsCoach, r.firstStats);
  check('TO HARBOR DOJO: the harbor in its colours, and its captain trains him', r.went.mode === 'train' && !r.went.ov && r.went.dojo === 'harbor' &&
    r.went.coach === 'captain' && r.went.look === 'harbor' && r.went.sun === 'high' && r.went.toast === 'NEW COACH: CAPTAIN!' && !r.went.newsDojo &&
    r.went.frame && r.went.line === 'COACH CAPTAIN: +50% SWIM SKILL', r.went);
  check('the coaches page shows the new coach: no more news', r.seen === false, r.seen);
  check('a new coach says who he is the first time', /^AHOY, KID!/.test(r.swim1.say) && !/AHOY/.test(r.swim2.say), [r.swim1.say, r.swim2.say]);
  check('the captain: 4 points of SWIM train 6, 4 of DIVE train 4', r.swim1.pts === 6 && r.swim1.k === 0.5 && r.swim2.pts === 6 && r.dive.pts === 4 && r.dive.k === 0, [r.swim1, r.dive]);
  check('the old duck picked again: no bonus, and the line says so', r.pickOld.coach === 'old' && r.pickOld.toast === 'OLD DUCK: NO SKILL BONUS' &&
    r.pickOld.line === 'WIN THE RACE HERE TO OPEN THE NEON DOJO' && r.swimOld.pts === 4, [r.pickOld, r.swimOld.pts]);
  check('El Grande is not met yet: not picked', r.pickGrande.coach === 'old' && r.pickGrande.toast === 'WIN THE HARBOR DOJO\'S RACE', r.pickGrande);
  check('the harbor races Pink Panic, 4% faster, with the traps, the swim and bike on HARD', r.harbor.rival === 'PINK PANIC' && r.harbor.extras &&
    r.harbor.legTier === 1 && r.harbor.robo.every((t, i) => Math.abs(t - [21, 17, 6][i] * 0.96) < 1e-9) && r.harbor.how === 'BEAT PINK PANIC\'S TIME', r.harbor);
  check('a win at the harbor opens the neon dojo and El Grande', r.harbor.opened === 'neon' && r.harbor.news.indexOf('NEW DOJO: NEON DOJO!') >= 0 &&
    r.harbor.news.indexOf('NEW COACH: EL GRANDE!') >= 0 && r.harborStats.harbor === 1 && r.harborStats.all === 2, [r.harbor.news, r.harborStats]);
  check('back to the old dojo: its look again, the coach kept', r.back.mode === 'train' && r.back.dojo === 'old' && r.back.coach === 'old' && r.back.look === '' &&
    r.back.toast === 'WELCOME TO THE OLD DOJO!', r.back);
  check('a second win at the old dojo opens nothing new; Robo-Duck faster for it, and on LEGEND', r.again.won && r.again.opened === null && !r.again.btn.length &&
    r.again.robo.every((t, i) => Math.abs(t - [21, 17, 6][i] * (1 - 0.18 / 4) * 0.84) < 1e-9) && r.again.rival === 'ROBO-DUCK', r.again);
  check('the golden dojo: Ace trains him, Golden Beak races him, and his race opens nothing', r.gold.dojo === 'gold' && r.gold.coach === 'ace' && r.gold.look === 'gold' &&
    r.gold.frame && r.goldRace.rival === 'GOLDEN BEAK' && r.goldRace.won && r.goldRace.opened === null && r.goldRace.legTier === 3 &&
    r.goldRace.robo.every((t, i) => Math.abs(t - [21, 17, 6][i] * 0.88) < 1e-9), [r.gold, r.goldRace.robo, r.goldRace.over]);
  check('play stats: where he went, the coach he picked, the race won and what it opened', r.ev.dojo.map((e) => e.dojo + (e.first ? '*' : '')).join() === 'harbor*,old,gold*' &&
    r.ev.coach.map((e) => e.coach).join() === 'old' && r.ev.win.filter((e) => e.opened).map((e) => e.dojo + '>' + e.opened).join() === 'old>harbor,harbor>neon' &&
    r.ev.start.dojo === 'gold' && r.ev.start.coach === 'ace', r.ev);
  // kept: after a reload he is still at the golden dojo, in its colours
  await page.reload();
  await page.waitForFunction(() => window.DDD && DDD.game && DDD.game.started, null, { timeout: 20000 });
  const kept = await page.evaluate(() => ({ dojo: DDD.debug.SAVE.dojo, coach: DDD.debug.SAVE.coach, look: DDD.world.look.id }));
  check('kept in the save: the dojo, the coach, the look', kept.dojo === 'gold' && kept.coach === 'ace' && kept.look === 'gold', kept);
  await page.close();
  return errors;
}

// ---------------------------------------------------------------- 7. ByteBrew: the real script, a stand-in for its server
async function bytebrew(browser) {
  console.log('ByteBrew');
  const errors = [];
  // no keys: nothing is loaded
  {
    const t = await open(browser);
    await t.page.waitForTimeout(1500);
    check('without keys nothing is loaded or sent', t.cdn.length === 0 && t.posts.length === 0, t.cdn);
    errors.push(...t.errors);
    await t.page.close();
  }
  // keys, but inside a claude.ai preview: nothing is loaded either
  {
    const t = await open(browser, { keys: { app: 'TEST-APP', key: 'TEST-KEY' }, host: 'duck-test.claudeusercontent.com' });
    await t.page.waitForTimeout(1500);
    const p = await t.page.evaluate(() => __ev('session_start')[0]);
    check('inside claude.ai: not loaded, and the events say so', t.cdn.length === 0 && t.posts.length === 0 && p.plat === 'claude', p.plat);
    errors.push(...t.errors);
    await t.page.close();
  }
  if (!SDK_FILE) { console.log('  (skipped the real script: no --sdk)'); return errors; }
  const t = await open(browser, { keys: { app: 'TEST-APP', key: 'TEST-KEY' } });
  await t.page.waitForFunction(() => DDD.track.sink, null, { timeout: 15000 }).catch(() => {});
  await t.page.evaluate(() => { DDD.debug.SAVE.told.dive = true; DDD.debug.startRun('dive'); DDD.debug.R.score = 3; DDD.debug.gameOver(); });
  await t.page.waitForTimeout(1200);
  const custom = () => t.posts.filter((p) => p.body.category === 'custom').map((p) => p.body.externalData);
  const c1 = custom();
  check('the script is loaded from its CDN, its hash checked', t.cdn.length === 1 && t.cdn[0] === SDK_URL);
  check('ByteBrew starts: our keys, our version', t.posts[0] && t.posts[0].key === 'TEST-KEY' && t.posts[0].body.game_id === 'TEST-APP' && t.posts[0].body.version_number === '1.1.0',
    t.posts[0] && { key: t.posts[0].key, game: t.posts[0].body.game_id, v: t.posts[0].body.version_number });
  check('events before ByteBrew was ready are not lost: session_start first', c1.length >= 5 && c1[0].eventType === 'session_start', c1.map((e) => e.eventType));
  const end = c1.find((e) => e.eventType === 'run_end');
  check('as ByteBrew wants them: key=value;key=value', end && /^game=dive;how=over;score=3;/.test(end.value), end && end.value);
  // off: ByteBrew stops; on: it goes on
  await t.page.evaluate(() => { DDD.debug.G.overlay = null; DDD.debug.setMode('settings'); });
  await t.page.waitForTimeout(800);
  const n0 = t.posts.length, c0 = custom().length;
  await t.page.evaluate(() => { DDD.debug.pages.settings.btns[3].on(); DDD.debug.startRun('dive'); DDD.debug.gameOver(); });
  await t.page.waitForTimeout(800);
  const cookie = await t.page.evaluate(() => document.cookie);
  check('PLAY STATS off: nothing more sent, ByteBrew told to stop', t.posts.length === n0 && /bb_tr_on=false/.test(cookie), { sent: t.posts.length - n0, cookie: cookie });
  await t.page.evaluate(() => { DDD.debug.G.overlay = null; DDD.debug.setMode('settings'); DDD.debug.pages.settings.btns[3].on(); });
  await t.page.waitForTimeout(1200);
  const c2 = custom().slice(c0);
  check('PLAY STATS on again: sent again, first that it is on', c2.length >= 1 && c2[0].eventType === 'setting' && /key=share;on=1/.test(c2[0].value), c2.map((e) => e.eventType));
  errors.push(...t.errors);
  // a new visit after stats were off and on in a visit without ByteBrew: its old "off" cookie must not keep it off
  await t.page.evaluate(() => { DDD.debug.pages.settings.btns[3].on(); });     // off (ByteBrew writes its cookie), saved
  await t.page.waitForTimeout(300);
  const t2 = t.page;
  const posts0 = t.posts.length;
  await t2.reload();
  await t2.waitForFunction(() => window.DDD && DDD.game && DDD.game.started, null, { timeout: 20000 });
  await t2.evaluate(() => { DDD.debug.setMode('settings'); DDD.debug.pages.settings.btns[3].on(); });   // on, in a visit that began with it off
  await t2.waitForFunction(() => DDD.track.sink, null, { timeout: 15000 }).catch(() => {});
  await t2.waitForTimeout(800);
  const c3 = t.posts.slice(posts0).filter((p) => p.body.category === 'custom').map((p) => p.body.externalData.eventType);
  check('a later visit: turned on again, ByteBrew starts despite its old cookie', c3.indexOf('setting') >= 0, c3);
  errors.push(...t.errors.filter((e) => errors.indexOf(e) < 0));
  await t.page.close();
  return errors;
}

let PORT;
(async () => {
  const srv = await serve();
  PORT = srv.address().port;
  const browser = await chromium.launch();
  const errors = [];
  try {
    for (const part of (process.env.ONLY ? process.env.ONLY.split(",").map((n) => ({ goals, bread, gear, bike, stats, tiers, dojos, bytebrew })[n]) : [goals, bread, gear, bike, stats, tiers, dojos, bytebrew])) {
      const e = await part(browser);
      if (e.length) { fails++; console.log('  ERRORS IN THE PAGE:\n    ' + e.join('\n    ')); }
      errors.push(...e);
    }
  } finally {
    await browser.close();
    srv.close();
  }
  console.log(fails ? 'FAIL (' + fails + ')' : 'PASS');
  process.exit(fails ? 1 : 0);
})();

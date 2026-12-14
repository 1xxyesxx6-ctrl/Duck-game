# Duck Dunk Diving: remake plan (draft 1)

Status: first draft, written in the cloud session on 2026-12-14. It has **not** been reviewed by
the Planner role yet; that review is the first job on the PC (see `WORKFLOW.md`, "First session").
Reference points: commit `e49357a` is the game as it stands, commit `a65c1a5` is the untouched
original.

Roles in this plan (Planner, Builder, Advisor, Helper) are defined in `WORKFLOW.md`. Which model
plays each role is set on the PC, not written in this repository.

## 1. Goal, and what "remake" means here

Goal: a clean, tested, portal-ready rebuild of Duck Dunk Diving that plays and feels like today's
game, then grows past it.

Working definition (decision D1, please confirm): **parity first, expansion second.**

- The current game is the specification. The remake is written from scratch in TypeScript.
- Every milestone ends with something playable.
- New features wait until the parity sign-off (M6). Where parity forces a change, the deviation is
  written in `DECISIONS.md` with the reason.
- Out of scope before M6: new mini-games, a new art style, multiplayer, app-store builds, new
  ways to earn money beyond the ad hooks the game already has.

Why rebuild instead of refactoring in place (recorded so nobody has to rediscover it):

- Game rules and drawing are mixed in each game file, so a run cannot be played without a browser.
- Randomness (`Math.random`, 22 uses in 4 files) and the clock (13 uses in 4 files, 3 of them in
  the developer panel) are used freely, so no run can be replayed.
- Everything hangs off one global (`window.DDD`) and depends on script load order, so an
  assistant has to read much of the game to change a little of it.
- Every menu is drawn on the canvas with a bitmap font of 51 characters (A to Z, digits and a few
  marks): no screen reader, no keyboard focus, no accented letters, no other alphabets.
- About 256 player-facing strings sit inside the code.
- The developer hooks (`D.debug`) are live in the production build.

## 2. The specification: what exists today

| Area | Today |
| --- | --- |
| Mini-games | 5: dive, swim, bike, wrestle, race day. Unlocks: swim needs dive best 3, bike needs swim best 5, wrestle needs bike best 2, race needs bike best 3. |
| Difficulties | 5 per game, opened by that game's level: NORMAL (level 1, skill x1), HARD (2, x2), EXPERT (4, x3), MASTER (6, x4), LEGEND (8, x5). A run uses NORMAL while the game's `told` flag is false (it has not been explained yet). |
| Variety | Dive: hoop, gull, beach ball, gold ring. Swim: five stretches (FISH CROSSING, JELLY JAM, ANCHORS AWAY, BUBBLE ALLEY, THE DEEP END) and rings. Bike: GO and HOP, ramps, roofs, boxes, tires, pigeons. Wrestle: 7 rival styles, grabs, double charges. Race day uses only the old obstacles. |
| Dojos | 4 (old, harbor, neon, gold), each with its own rooftops, sky, race rival and coach. Rivals: Robo-Duck, Pink Panic, Night Duck, Golden Beak, each faster than the last (+4%, +8%, +12%). Coaches: Old Duck, Captain (+50% swim skill), El Grande (+50% wrestle), Ace (+50% bike). A first race win opens the next dojo; a win pays 25 bread at the old dojo, up to 100 at the gold one. |
| Items | 23: 8 hats, 3 face, 2 neck, 2 back, 8 skins (6 earned, 17 bought), plus 3 perks. Worn gear changes how the duck plays. |
| Daily | 14 kinds of daily goal and a gift ladder of 20, 30, 40, 50, 60, 80, 120 bread. |
| Screens | 8 pages (home, train, stats, play, shop, settings, dojos, coaches), 5 overlays (game over, pause, how-to, difficulty picker, daily), intro and ending comics. |
| Art and sound | 31 sprite sheets, 300 frames (about 660 KB of assets, about 1 MB served in all). Sound is synthesized in the browser, no audio files. Logical canvas 1920 x 1080 plus a taller layout for phone-shaped screens. |
| Save | One versioned save (v2, 16 top-level keys) in browser storage. |
| Analytics | Event list in `ANALYTICS.md`, including what ended each run; an optional sink that stays off until keys exist; a developer device sends nothing. |
| Developer tools | A passphrase-gated panel (time travel, unlocks, start any run, wipe save). Developer-only: it must not exist in portal builds. |
| Tests that exist | `tools/meta_test.js` (148 checks), `tools/play_test.js` (real-time robot players), `tools/check_art.py`, and the robots in `tools/legacy_sims/`. |

Sources of truth, in order of trust:

1. The PNG sheets and manifests in `assets/`. Of the original 242 sprites, 74 cannot be redrawn
   by the art kit, so the sheets *are* the art: copy them byte for byte, never regenerate them.
2. The constants in the code (gravity, hop speed, ramp sizes, tier tables). Copy them exactly into
   data tables, then prove them with the tests below.
3. The robot numbers (`tools/legacy_sims/README.md`).
4. The 148 meta checks, as a behavior list.
5. `ANALYTICS.md`.

### Do-not-regress list

These were decided on purpose. A Builder must not "fix" them without an Advisor ruling.

- Bike: hold GO to pedal, let go and he coasts to a stop; HOP clears boxes and tires; roofs are
  long enough and boxes and tires leave about a second to react; a second tap during a spin is
  the player's own risk. Every death must have a visible cause. A mouse cannot hold GO and click
  HOP at once (accepted; keyboard SPACE or D plus UP, or two fingers, can).
- Race day leaves out the new obstacles; only the lesson-era ones appear.
- Difficulty: each step up must pay more skill per point than the one below, even though robots
  score less there. Dive's two hardest tiers were made gentler; LEGEND wrestling starts one rival
  easier.
- Ads: rewarded only after a tap; mid-game only between runs; never during a run.
- Analytics: stats off sends nothing; a developer device sends nothing.
- Look: hand-drawn, MS Paint style. Rank and level show in menus only. US spelling in player text;
  the duck is "he", the player is "they".

## 3. Strategy

1. **The old game is frozen and kept as the yardstick.** It lives in `legacy/` of the new repo with
   a hash list. It is never edited.
2. **Parity is measured, not felt.** Cheaper builders cannot judge feel, so every behavior gets a
   number or an exact trace to match (section 4).
3. **Deterministic by construction.** The rules run at a fixed 60 steps a second with a seeded
   random generator and an injected clock. A run is then `(seed, difficulty, loadout, inputs)`,
   which gives replays, fast robot tests in plain Node, daily-seed challenges later, and bug
   reports that reproduce.
4. **Content is data.** Items, perks, difficulties, dojos, coaches, rivals, goals and obstacle
   stretches are typed tables, not code.
5. **Playable at every milestone.** Vertical slices, never a long dark stretch.
6. **Small pieces.** Files stay under about 300 lines; a task should need at most six files read.
   This is what makes work by a context-limited Builder reliable.
7. **Fairness is a test.** Every generated hazard sequence must be provably clearable (section 4).

## 4. Parity contract and tests

| ID | What must match | How it is checked |
| --- | --- | --- |
| P1 | Content: counts, names, prices, unlock levels, texts | A script exports the legacy tables to `legacy/export.json`; a test diffs the remake's data tables against it. |
| P2 | Balance: how far robots get on each game, difficulty and dojo, and what ends their runs | Node robots in the remake vs `baselines/legacy.json` (M0). Starting rule: the remake's mean lies inside the legacy 95% interval plus a 5% practical margin, and each run-end cause is within a set number of points. M0 turns this into numbers from the legacy's measured run-to-run spread. |
| P3 | Feel: gravity, hop, pedal, ramp trajectories | Exact trajectory tests ("ramp 2 at speed v lands at x, within 1 px"), values taken from the legacy. |
| P4 | Look: key screens at three sizes | Screenshot diff against legacy captures (`tools/legacy_sims/shots/`). Deliberate changes are re-baselined with a note. |
| P5 | Meta rules: bread, skill, unlocks, daily, save | Each of the 148 legacy checks maps to a remake test; a script lists any unmapped check. |
| P6 | Analytics: event names and properties | Contract test generated from the event types; `ANALYTICS.md` is produced from the same types. |

**Determinism spike (M0, decides how strong P2 and P3 can be).** Make the legacy deterministic
from outside: a Playwright init script swaps `Math.random` for a seeded generator and freezes the
clocks, and `D.debug.step` plays fixed steps. If two runs with the same seed and the same input
script give identical traces, then the legacy can produce golden traces: P3 becomes an exact match,
generated layouts can be compared exactly wherever the remake consumes random numbers in the same
order, and a recorded legacy run can be replayed in the remake. If something else leaks time or
randomness, fall back to the statistical P2 only. Either way the remake itself is deterministic.

**Fairness tests (new).** Every hazard declares its *telegraph*, the least time the player can see
it before it can hurt. For each generator, run 10,000 seeds per difficulty and assert: a perfect
solver never dies, every hazard gives at least its telegraph (never less than the legacy's), and
each sloppy robot's deaths are logged by cause so that "unfair" deaths show up as a number. This
encodes the bike complaint that started the rework.

Test layers:

| Layer | Tool | Runs | Protects |
| --- | --- | --- | --- |
| Unit | Vitest | every save, in CI | rules, data tables, save migrations |
| Property | Vitest + a small generator | CI | solvability, telegraphs, save round trips |
| Sim and robots | Node, no browser | CI (quick set), nightly (full) | parity P2, run-end causes |
| Replay golden | Node and Chromium | CI | same inputs, same final state, in both |
| End to end | Playwright, real time, uneven frame times | CI per milestone | the real loop, input, pause, ads stubs |
| Visual | Playwright screenshots, 6 sizes small phone to ultrawide | milestone gates | parity P4, layout bugs |
| Performance | Chromium with CPU slowed 4x | milestone gates | frame time, memory, payload |
| Soak | 30 minutes of robot play | M5 and M6 | leaks, stalls |
| Analytics contract | Vitest | CI | P6, no personal data in events |

## 5. Stack and architecture

Decision ADR-001 (proposed): TypeScript (strict), Vite, Canvas 2D, Vitest, Playwright, ESLint and
Prettier, GitHub Actions. Current Node LTS.

Rejected: Phaser or PixiJS (not needed for a sprite game this size, and they add weight and
upgrade churn); Godot or Unity web export (larger download and slower start than a hand-made
canvas game on portals; revisit only if an app-store build becomes a goal); staying on plain
JavaScript (no types means more silent mistakes by a Builder).

New repo layout (root of the remake repo):

```
src/
  core/       fixed-step clock, seeded random, input actions, events, scenes, save store, text lookup
  sim/        dive/ swim/ bike/ wrestle/ race/  (pure rules; no drawing, no clock, no Math.random)
  data/       typed tables: tuning, difficulties, items, perks, dojos, coaches, rivals, goals, stretches
  meta/       progression, bread, shop, daily, dojo travel, story state (pure logic over save data)
  render/     sprite atlas, camera, particles (own cosmetic random), one draw module per game
  ui/         pages, overlays, bitmap-font text, buttons, layout; later an accessibility mirror
  platform/   adapters: local, CrazyGames; later others. Ads, storage, locale, user id
  analytics/  typed events, sinks (none, console, ByteBrew), consent gate, ANALYTICS.md generator
  dev/        developer panel, time travel, invincible switch; compiled out of portal builds
assets/       PNG sheets and manifest, hash-checked; audio recipes
tests/        unit, property, sim, replay, e2e, visual, perf
tools/        Node robots, baselines, art kit (Python), asset checker, generators
legacy/       frozen old game, legacy robots, baselines, export.json (read-only)
handoff/      this plan, workflow, decisions, state, task cards
```

Rules (checked by lint and tests wherever possible):

1. `sim/` and `meta/` import only `core/` and `data/`. Never `render/`, `ui/` or `platform/`.
2. No `Math.random`, `Date` or `performance.now` in `sim/` or `meta/`. Time and randomness are
   passed in. A lint rule enforces it.
3. The rules step 60 times a second; drawing interpolates. State is plain data, so saves, replays
   and debugging are trivial.
4. Anything that must replay the same in every browser avoids `Math.sin`, `cos` and `atan2` (engines
   may differ in the last digits). Ramp angles and similar values are precomputed in data tables.
5. The rules emit typed events (`dunk`, `hit`, `death` with a cause); sound, particles and
   analytics listen. The rules never call them.
6. Player-facing text is always a key (`t('home.play')`); a lint rule bans literals in `ui/`.
7. Every number a designer might tune lives in `data/`, with its unit and what it changes.
8. The save is versioned, checked when loaded, and migrated by pure functions; unknown keys are
   kept.
9. Three builds from one codebase: `dev` (panel, hooks, time scale), `preview` (relative paths, no
   portal code, for artifact-style previews) and `portal` (SDK, no developer code, minified, size
   budget). A test searches the portal bundle for developer code.
10. Each folder has a short README: what it owns and what it must never do.

Decision D7 (UI): keep the canvas-drawn menus and bitmap font for parity, but put all text behind
one interface so another script can fall back to system fonts later, and add an accessibility
mirror (real buttons and labels for screen readers and keyboards) at M5. Alternative: DOM menus.

## 6. Milestones

Sizes are a rough guide: S under 10 task cards, M 10 to 20, L 20 to 30, XL more. The Planner
replaces them with a real breakdown at the start of each milestone.

| ID | Name | Size |
| --- | --- | --- |
| M0 | Ground truth and setup | S |
| M1 | Core and the DIVE slice | L |
| M2 | SWIM and BIKE | XL |
| M3 | WRESTLE and RACE | L |
| M4 | Meta layer | XL |
| M5 | Platform, performance, accessibility | L |
| M6 | Parity sign-off and launch candidate | M |
| M7+ | Expansion | open |

Order: dive first (simplest rules, proves the pipeline); swim and bike next (bike has the hardest
physics and the most past bugs, and race day reuses both); wrestle is a state machine; race
composes the others; meta comes after because daily goals read from the games; platform last
because portal rules must be read when they are integrated (stub adapters exist from M1 so nothing
waits).

**M0, ground truth and setup.** Exit when:
- `legacy/` holds the frozen game with a hash list, tagged.
- The determinism spike has a written result (feasible or not, and what that means for P2 and P3).
- `baselines/legacy.json` has every robot x game x difficulty x dojo cell with at least 200 runs:
  mean, spread, 10th, 50th and 90th percentile, run-end causes, and the exact command line.
- `legacy/export.json` holds the content tables, with a verifier script.
- The skeleton builds and `npm run check` is green in CI.
- ADR-001 to ADR-006 are written, D1 to D9 are answered, `STATE.md` is live.

**M1, core and the DIVE slice.** Exit when:
- Dive plays in a browser on all 5 difficulties, with hoop, gull, ball and ring, and a bare start
  and result screen.
- Same seed and inputs give the same final state hash in Node and in Chromium.
- Both dive robots are inside the P2 bands on every difficulty, run-end causes included.
- Sheets are copied byte for byte (hash list) and the atlas loader draws legacy frames; the dive
  scene passes P4.
- A frame-time budget, set in M0 (starting point: hold 60 fps with the CPU slowed 4x), is met.
- The real-time end-to-end run with uneven frame times passes.

**M2, SWIM and BIKE.** Exit when:
- Swim: the five stretches and rings, plus the old pool for race day; robot parity on all tiers.
- Bike: GO and HOP, ramps, roofs, boxes, tires, pigeons, double flips; fairness tests pass on
  10,000 seeds per difficulty; trajectory tests (P3) match legacy; every death has a logged cause.
- Both inside the P2 bands.

**M3, WRESTLE and RACE.** Exit when:
- Wrestle: 7 rival styles, grabs, double charges, 5 difficulties; the human-reaction robot is
  inside the bands.
- Race: 4 dojo rivals with their speed steps; the standard robot wins at the old dojo in about 36
  seconds (the legacy figure); the ending plays.

**M4, meta layer.** Exit when:
- Progression and visible skill gain, the 5 unlock levels, 23 items and 3 perks with their effects,
  4 dojos and coaches, daily goals and the gift ladder, stats, story and ending, settings, how-to
  overlays: all 8 pages and 5 overlays.
- Save v1 with migration scaffolding and tests; the checker lists 0 unmapped legacy checks (P5).
- Text keys cover 100% of player-facing strings.
- The clock is injected so tests and the developer panel can move days.

**M5, platform, performance, accessibility.** Exit when:
- A portal build with the CrazyGames adapter. Ad rules checked against the portal's *current* docs
  at this point (they change); consent and analytics gating decided with the same check, because
  its players include under-18s and people in the EU and UK.
- Payload and frame budgets met; 30-minute soak clean.
- Accessibility: reduced motion and flashing switches, color-safe cues, accessibility mirror for
  menus, remappable keys if cheap.
- Real-device matrix passed (the owner's phone plus at least one low-end phone).

**M6, parity sign-off and launch candidate.** Exit when:
- A parity report shows P1 to P6 green or every deviation approved by the owner.
- No open bug that ends a run unfairly or loses a save.
- The owner has played every game, on a phone, start to finish.
- The Planner records go or no-go.

**M7 and on, expansion.** Each item ships behind a flag with its own cards and analytics. The
starting list is in section 8.

## 7. Risks

| Risk | What helps |
| --- | --- |
| A rewrite drags on | Playable every milestone; parity before new features; the old game keeps working as the fallback. |
| A subtle mistake in a port | Exact traces where the spike allows, bands where not, replays, a Planner review at every gate. |
| Balance drift | Constants only in `data/`; any change needs before and after robot tables and an Advisor ruling; tolerances are never loosened to get green. |
| The art gap (74 sprites cannot be redrawn) | Sheets are copied and hash-checked; new art goes through the art kit only. |
| The Builder runs out of context | Small files, folder READMEs, task cards that name at most six files, one card per session, `STATE.md` as memory. |
| Portal rules change | Read the current docs at M5 and again before launch; adapters isolate the SDK. |
| The repository is public | Make the remake repo private from day one (D3). Never commit keys or the developer passphrase; only a salted hash may appear. |
| Phones: iOS audio unlock, safe areas, memory, low-end speed | Real devices in M5, CPU-slowed runs from M1, budgets written down. |
| Replays differ between browsers | Rule 4 (no trig in the rules) plus golden replays run in both Node and Chromium. |
| One person owns all context | `DECISIONS.md` and `STATE.md` record the why, so any fresh session can continue. |

## 8. Expansion backlog (M7 and on)

From the earlier wish list and the analytics:

- Item pack; levels and gear that change how the duck plays.
- Bike runs that get harder the longer they last.
- A clearer step for swim's EXPERT.
- An invincible switch in the developer panel for tuning.
- A daily seed challenge with a shareable result card; later leaderboards if the portal allows.
- More dojos, rivals and coaches; seasons and events.
- Languages (needs the text interface from D7).
- A retention dashboard: day-1, day-7 and day-30 return, session length, what ends runs; then use
  it to order this list.

## 9. Decisions (defaults apply unless the owner says otherwise)

| ID | Question | Default |
| --- | --- | --- |
| D1 | What does "remake" mean? | Parity first, then expand. Alternatives: refactor in place; redesign the game. |
| D2 | Where does it live? | A new repo with `legacy/` inside; the current repo stays as the archive. |
| D3 | Public or private? | Private, from day one. (The current repo is public: its code and art are visible.) |
| D4 | Where does it ship first? | CrazyGames, desktop and mobile browsers; adapters keep other portals easy. App stores are out of scope. |
| D5 | Art? | Keep the style and every sheet; new art through the art kit. |
| D6 | Old saves? | Not imported (the game is unreleased). The new save is versioned from the start. |
| D7 | Menus? | Canvas and bitmap font for parity, text behind one interface, accessibility mirror at M5. |
| D8 | Languages? | English only for parity, with text keys everywhere. |
| D9 | Analytics? | Keep the event schema and a consent gate; pick the sink at M5 after reading the portal's rules. |

## 10. Not known from here

- The portal's current ad, size and analytics rules (read them at M5).
- Which phones the owner has besides the one in use, and which operating system the PC runs.
- How the legacy behaves in a real browser on a real phone; every number so far comes from robots
  in a desktop browser.

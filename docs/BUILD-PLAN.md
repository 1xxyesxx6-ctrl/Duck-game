# Duck Dunk Diving: the build plan for the remake

Planned 14 December 2026. The remake is built in milestones, M0 to M11, each ending in something that can be played or
checked. Tick a task (`[x]`) in the same commit that finishes it.

## Who does what

The work runs in Claude Code on the owner's PC (`HANDOFF.md` sets it up).

| Who | Does | How |
| --- | --- | --- |
| **Opus** | Plans: specs, approaches for hard tasks, reviews at the end of a milestone, playtest notes turned into tasks, balance decisions | Plan mode (the `opusplan` model uses Opus there). Also the **advisor** Sonnet consults on hard calls |
| **Sonnet** | Writes the code and the tests for each task | The normal mode with `opusplan` |
| **Haiku** | Small, mechanical jobs: moving files, data rows from a given spec, docs and changelog, running checks and summing up failures, re-packing art | The `haiku-helper` agent (`.claude/agents/`) |
| **You** | Decisions, playtests, hand-drawn art, uploading to CrazyGames | |

Task tags:

- **plan first**: start in plan mode, so Opus plans it before Sonnet writes it.
- **ask the advisor**: Sonnet consults the advisor before choosing an approach, and again if a test fails twice for a
  reason it doesn't understand.

## How a task is done

1. Read the task here and the sections of `GAME-DESIGN.md` and `ARCHITECTURE.md` it names.
2. A **plan first** task: plan in plan mode and get the plan accepted.
3. Write the code and its tests.
4. Done means: `npm run lint`, `npm run typecheck` and `npm test` pass; `npm run e2e` passes when screens changed; the
   task's own "done when" holds.
5. One branch and one PR per task, titled with the task id (`M2.1 DIVE rules`), as in `RULEBOOK.md` 8. Tick the task.

## The sport checklist

Every sport (M2 to M6, and any new sport later) is done when it has all of these:

- [ ] `rules.ts` and `tune.ts` from its section of `GAME-DESIGN.md`, with unit tests and a determinism test
- [ ] `bot.ts`, playing at skill 0 to 1; a test that it finishes 100 runs without getting stuck
- [ ] `view.ts`: art, animation, the feel kit, sounds
- [ ] Its event kinds and modifiers, and 2 events in place 1's data
- [ ] Endless, with stages
- [ ] Its first-10-seconds teaching line and hand
- [ ] Its result stats (for missions and the book) and its `end` values (for play stats)
- [ ] Balance report within target (`ARCHITECTURE.md`, section 12)
- [ ] Browser test: one event played start to finish at both screen sizes

---

## M0. Set up

The repository is ready and Claude Code is set up on the PC.

- [ ] **M0.1 Move the demo into `demo/`.** Haiku. Small.
  `git mv` the demo's files (`index.html`, `style.css`, `src/`, `assets/`, `tools/`, `README.md`, `ANALYTICS.md`) into
  `demo/`. Done when: `demo/index.html` plays from a local server, and `node demo/tools/play_test.js dive` passes.
- [ ] **M0.2 Start `game/`.** Sonnet. Medium. Plan first.
  Vite, TypeScript (strict), Phaser 4, Preact and signals, Vitest, Playwright, ESLint, Prettier, with exact versions
  (`ARCHITECTURE.md`, section 1). Scripts: `dev`, `build`, `preview`, `test`, `e2e`, `lint`, `typecheck`, `balance`,
  `art`. Done when: `npm run dev` shows a Phaser scene with an HTML button over it, and every script runs.
- [ ] **M0.3 The lint rule for pure code.** Sonnet. Small.
  `sports/*/rules.ts`, `sports/common/` and `systems/` may not import Phaser, Preact or browser globals, or use
  `Math.random`, `Date` or `performance.now`. Done when: a test file that breaks the rule fails lint.
- [ ] **M0.4 GitHub setup.** Sonnet. Medium. You make `main` the default branch first.
  Everything in `RULEBOOK.md` 10: the ruleset, workflows, labels, milestones, board, issue forms, PR template,
  Dependabot, the Claude workflows. Done when: a test PR shows every check, a preview link and an APK.
- [ ] **M0.5 The phone apps.** Sonnet. Small.
  Capacitor with Android and iOS projects in `game/`. Done when: the empty game runs on an Android phone or emulator
  (checked by you).

## M1. The core

Everything the sports and menus stand on.

- [ ] **M1.1 The loop, random numbers and input.** Sonnet. Medium. Plan first, ask the advisor.
  `core/loop.ts` (60 ticks a second, accumulator, draws in between), `core/random.ts` (seeded), `core/input.ts` (one
  or two buttons from touch halves, mouse, keys; side swap), and the `SportRules` contract (`ARCHITECTURE.md`, 4).
  Done when: a test runs a dummy sport twice with the same seed and presses and gets the same state.
- [ ] **M1.2 Events and time.** Sonnet. Small.
  A typed event bus; `now` passed in everywhere, from one clock in `main.ts`.
- [ ] **M1.3 State and the save.** Sonnet. Medium. Plan first, ask the advisor.
  The state shape, version 1, the migrations list, saving 2 s after a change and when hidden, the last good copy.
  Done when: tests save, load, migrate a made-up version 0, and recover from a broken save.
- [ ] **M1.4 The platform layer.** Sonnet. Medium.
  `platform/local.ts`, `platform/crazygames.ts` and `platform/capacitor.ts` with a fake ad until M10.9
  (`ARCHITECTURE.md`, 10). Done when: locally a rewarded ad shows the
  fake panel and resolves true; on CrazyGames' QA tool the SDK initialises (checked by you).
- [ ] **M1.5 Art into the game.** Sonnet. Medium.
  `art/pack.py`: turns the demo's sheets and `manifest.js` frames (`[sheet, x, y, w, h, anchor x, anchor y]`) into
  Phaser atlases with pivots, adds the kit's new sprites and `art/hand/` PNGs. The Boot scene loads them with a progress
  bar. Done when: a test scene shows the duck in every pose, anchored right.
- [ ] **M1.6 The menu kit.** Sonnet. Medium.
  Preact mounted over the canvas; CSS colours and sizes from `ART-GUIDE.md`; button, panel, tabs, badge, toast, modal,
  progress bar, star row, bread count. Done when: a kit page in dev shows each at 1280×720 and 390×844.
- [ ] **M1.7 Sound.** Sonnet. Small.
  Port the demo's synthesised effects (`demo/src/engine.js`) and add a music player; mute for ads and settings.
- [ ] **M1.8 Test tools.** Sonnet. Medium.
  Helpers for determinism tests, a bot runner (`tools/balance.ts`) that prints star rates per event, and the first
  browser test (boot to a test scene, no console errors).

## M2. DIVE, the first sport from end to end

The pattern every other sport copies. **Gate: a playtest where people ask for one more dive.**

- [ ] **M2.1 DIVE rules.** Sonnet. Large. Plan first, ask the advisor.
  `GAME-DESIGN.md` 6.2: the power bar, the jump, tuck and open, flaps (two, a tap under 0.18 s), entries by angle, the
  score, boards of 3, 5 and 10 m, the combo. Done when: tests cover each, and the determinism test passes.
- [ ] **M2.2 DIVE bot and balance.** Sonnet. Medium.
  Done when: bots at 0.3, 0.6 and 0.9 give clearly different score spreads on a test event.
- [ ] **M2.3 DIVE view.** Sonnet. Large.
  The tower, the boards, the pool and ring (demo art), the duck's poses through a dive, camera, splashes by entry,
  slow motion on a RIP, hit-stop, the judges and their cards. Done when: an event plays with sounds and every entry
  looks different.
- [ ] **M2.4 Events, results and stars.** Sonnet. Medium. Plan first.
  `sports/common/`: running an event from its data row, the results screen (score, stars, bread, XP, AGAIN, NEXT).
  Three dive events in `data/events.ts`. Done when: the three play in a row from a test menu.
- [ ] **M2.5 Endless DIVE.** Sonnet. Small.
  3 misses, stages. Done when: a bot plays it to stage 3.
- [ ] **M2.6 Modifiers.** Sonnet. Medium.
  Wind, a drifting ring, hoops, gulls, the beach ball, night, the small ring, the gold ring.
- [ ] **M2.7 First playtest.** You, then Opus. Small.
  3 to 5 people, watched, not helped; notes in `docs/playtests/` (template there). Opus turns the notes into tasks.

## M3. SWIM

The sport checklist, from `GAME-DESIGN.md` 6.3: breath, the dolphin kick, speed as score, deep against surface, junk
and currents, the pool vacuum chase. **M3.1** rules (plan first, ask the advisor), **M3.2** bot, **M3.3** view,
**M3.4** events and modifiers, **M3.5** endless. Sonnet; large in all.

## M4. BIKE

The sport checklist, from `GAME-DESIGN.md` 6.4: GO and TRICK, flips and the superman, clean landings, the combo, high
and low lines, the big jump. **M4.1** rules (plan first, ask the advisor), **M4.2** bot, **M4.3** view (the demo's
rooftops), **M4.4** events and modifiers, **M4.5** endless. Sonnet; large in all.

## M5. WRESTLE

The sport checklist, from `GAME-DESIGN.md` 6.5: two-sided rules for both ducks.

- [ ] **M5.1 WRESTLE rules.** Sonnet. Large. Plan first, ask the advisor.
  Jab, charge, brace, grab, the ring line, stamina, rounds. Both ducks run the same code, each fed its own buttons.
- [ ] **M5.2 Rival styles.** Sonnet. Medium. Ask the advisor.
  The bot with styles (heavy, fast, grabber, bully, sneaky, champ) and honest or faked tells by level.
- [ ] **M5.3 View.** Sonnet. Large. The ring behind the dojo, both ducks' moves, dizziness, throws, ring-outs.
- [ ] **M5.4 Teaching, events, endless.** Sonnet. Medium. PUSH first, then BRACE, then GRAB; the gauntlet.
- [ ] **M5.5 Playtest of DIVE, SWIM, BIKE and WRESTLE.** You, then Opus.

## M6. RACE

- [ ] **M6.1 Legs.** Sonnet. Medium. Plan first. Distance versions of SWIM and BIKE, and the finishing dive.
- [ ] **M6.2 Rivals on screen.** Sonnet. Medium. Three bot rivals running the same rules, positions, the leader line.
- [ ] **M6.3 Transitions and the finish.** Sonnet. Medium. The tap-timing changeovers, the photo finish, stars by place.

## M7. The loops

What makes people come back. **Gate: a 5-minute session has a start, a middle and a reason to return.**

- [ ] **M7.1 The economy sheet.** Opus, with Haiku. Medium. Plan first.
  A spreadsheet (or `tools/economy.ts`) of bread, XP and stars in and out against the targets in `GAME-DESIGN.md` 5
  and 11. Changes go into `data/economy.ts`.
- [ ] **M7.2 Career.** Sonnet. Medium. Places, events, star gates, the career map screen, PLAY's one tap to the next
  event.
- [ ] **M7.3 Progression.** Sonnet. Small. Sport XP, levels, skill points; level-ups on the results screen.
- [ ] **M7.4 The skill tree.** Sonnet. Large. Plan first. The 5 branches (`GAME-DESIGN.md` 8.1), the screen, how a
  sport's rules read skills, refunds.
- [ ] **M7.5 The dojo.** Sonnet. Large. Plan first, ask the advisor.
  Stations, students, earning while away (with the clock rules in `ARCHITECTURE.md` 6), collecting, the ad double, the
  morning drill, and the Dojo scene as the home screen's background.
- [ ] **M7.6 Daily.** Sonnet. Medium. Daily bread, three missions a day, the weekly challenge's seed.
- [ ] **M7.7 The closet and the shop.** Sonnet. Medium. Clothes (looks only), buying, wearing, the duck big in the middle.
- [ ] **M7.8 Playtest of the loops.** You, then Opus.

## M8. Wild gear and easter eggs

- [ ] **M8.1 Wild gear as modifiers.** Sonnet. Medium. Plan first. Wearing a piece in endless and wild challenges;
  trials and keeping by ads or bread.
- [ ] **M8.2 The four shop pieces.** Sonnet. Large. BALLOON HAT, PIRATE HAT, WITCH HAT, VIKING HELMET: world art and
  one rule each.
- [ ] **M8.3 The two found pieces.** Sonnet. Large. SPACE SUIT and HOCKEY MASK, in original designs (`GAME-DESIGN.md` 10).
- [ ] **M8.4 Easter eggs and the rumour board.** Sonnet. Medium. The six triggers as data; hints earned one at a time.
- [ ] **M8.5 The collection book.** Sonnet. Medium. Feats, found things as silhouettes until found, rewards.

## M9. The front door and the story

**Gate: a new player is playing within 20 seconds and finishes the tutorial in under a minute.**

- [ ] **M9.1 Story outline.** Opus. Small. Plan first. The five chapters' scenes, panel by panel, from
  `GAME-DESIGN.md` 14.
- [ ] **M9.2 The intro and the tutorial.** Sonnet. Medium. Plan first. `GAME-DESIGN.md` 13.
- [ ] **M9.3 The home screen.** Sonnet. Large. The dojo scene, the tabs, PLAY, badges, the corner counts.
- [ ] **M9.4 Chapter scenes and the ending.** Sonnet. Medium.
- [ ] **M9.5 Settings and accessibility.** Sonnet. Small. `GAME-DESIGN.md` 16.

## M10. Content, polish and launch

- [ ] **M10.1 All 40 events and 5 races in data.** Haiku for the rows, Sonnet for new modifiers. Medium.
  Done when: `npm run balance` is within target for every event.
- [ ] **M10.2 Hand-drawn art.** You. Large. The list in `ART-GUIDE.md`.
- [ ] **M10.3 ROBO LAB, the fifth place.** Sonnet. Medium.
- [ ] **M10.4 Music.** You and Sonnet. Medium. A loop per place, licensed or made for the game.
- [ ] **M10.5 Play stats.** Sonnet. Medium. Decide ByteBrew or CrazyGames' numbers only (`PLAN.md`, decisions), then
  the events in `GAME-DESIGN.md` 17.
- [ ] **M10.6 Performance.** Sonnet. Medium. The budgets in `ARCHITECTURE.md` 13, on a real phone.
- [ ] **M10.7 CrazyGames checks.** You and Sonnet. Small. Every requirement checked on the live docs, the QA tool,
  thumbnail and cover in the sizes the portal asks for.
- [ ] **M10.8 Submit to Basic Launch.** You.
- [ ] **M10.9 Phone ads and purchases.** Sonnet. Medium. Ask the advisor.
  The ad network's plugin (`PLAN.md`, open decisions), consent forms, banners, "no ads". Done when: test ads play on
  an Android phone, and "no ads" stops midgame ads and banners.
- [ ] **M10.10 Store releases.** You and Sonnet. Medium.
  Google Play and Apple developer accounts (pay for them here, not before), store pages, privacy labels, app icons and screenshots. Google Play asks new
  personal accounts for a closed test before the first release: check its current rules. The iOS build runs on
  GitHub's macOS runners.

## M11. VERSUS

After launch, once the numbers show players stay.

- [ ] **M11.1 Ghost races.** Sonnet. Large. Plan first. Runs stored as seed and presses; a small server.
- [ ] **M11.2 The WRESTLE server.** Sonnet. Large. Plan first, ask the advisor. Choose Colyseus or Durable Objects;
  lockstep with input delay.
- [ ] **M11.3 Matchmaking, rooms and invites.** Sonnet. Large. CrazyGames rooms through the SDK, invite links.
- [ ] **M11.4 Ranked fights, ranks and seasons.** Sonnet. Medium. Skills and wild gear off.

# Duck Dunk Diving: the plan

Updated 14 December 2026. **Start here.** Nothing of the remake is built yet; this is the plan and the outline.

## The remake in short

The demo in this repository proved the idea: a duck, dumped for a Robo-Duck, trains at a run-down dojo, in quick
one-button sports. It is too simple, its runs all feel the same, and nothing pulls a player back. The remake rebuilds
it from scratch as a game of **five-minute sessions that lasts for hours**: an addictive, quick-hit phone game that
earns from ads, on **Google Play, the App Store and the web** (CrazyGames), from one code base.


- **A proper front door:** an intro under 20 seconds that turns into a tutorial under a minute, then the home screen.
- **Better sports:** DIVE (trick diving), SWIM (breath and speed), BIKE (rooftop tricks), WRESTLE (the same moves for
  both ducks, so players can later fight each other) and RACE (the triathlon), each with a risk dial, a combo, events
  with modifiers, and an endless mode.
- **A career:** five places, 40 events and 5 races, 135 stars, a story in chapters.
- **The dojo:** an idle side game. It earns while the player is away and is rebuilt room by room; it feeds the sports
  and the sports feed it.
- **A skill tree**, five branches, 80 points.
- **Wild gear:** clothes, unlocked by ads or bread or found as easter eggs, that turn a sport into something else
  (a space suit takes SWIM to space; a hockey mask makes WRESTLE pull ducks in).
- **A streamlined UI:** one tap from home to a run, four tabs.
- **VERSUS** last: WRESTLE against real players, after launch.

## Read in this order

1. `RULEBOOK.md`: the rules, structure, code and GitHub workflow. It wins over every other document.
2. `docs/GAME-DESIGN.md`: what the game is.
3. `docs/ARCHITECTURE.md`: how it's built.
4. `docs/BUILD-PLAN.md`: every task, in order, with who does it.
5. `docs/ART-GUIDE.md`: the look and the art pipeline.
6. `docs/HANDOFF.md`: taking it to Claude Code on your PC.
7. `CLAUDE.md`: Claude Code's entry point; it loads `RULEBOOK.md`.

## How it's built

Locally, in Claude Code on the owner's PC:

- **Opus plans** (plan mode, with the `opusplan` model), as in the planning sessions so far.
- **Sonnet writes the code**, and consults **Opus as its advisor** on hard calls (`advisorModel: opus`).
- **Haiku does the small jobs**, through the `haiku-helper` agent.

The stack: **TypeScript, Vite, Phaser 4** for the sports and scenes, **HTML and CSS with Preact** for the menus,
**Capacitor** for the Android and iOS apps, **Vitest and Playwright** for tests. The sports' rules are pure and deterministic, so bots can play thousands of runs to
tune them, runs can be replayed, and the online server can reuse them.

## Milestones

| | Milestone | Ends with |
| --- | --- | --- |
| M0 | Set up | The demo in `demo/`, the empty remake running, Claude Code set up |
| M1 | The core | Loop, input, save, platform, art, menu kit, sound, test tools |
| M2 | DIVE from end to end | **Gate:** people ask for one more dive |
| M3 | SWIM | The sport checklist done |
| M4 | BIKE | The sport checklist done |
| M5 | WRESTLE | **Gate:** a playtest of all four sports |
| M6 | RACE | The triathlon against three rivals |
| M7 | The loops: career, levels, skill tree, dojo, daily, closet | **Gate:** a 5-minute session has a reason to come back |
| M8 | Wild gear, easter eggs, the collection book | Six pieces, six eggs |
| M9 | The front door and the story | **Gate:** a new player plays within 20 seconds |
| M10 | Content, art, music, phone ads, stores, launch | On Google Play, the App Store and CrazyGames |
| M11 | VERSUS | Real players wrestle each other |

## Decisions

### Made

| Decision | When |
| --- | --- |
| Rebuild the game from scratch; keep the demo in `demo/` as a reference | 14 Dec 2026 |
| TypeScript, Vite, Phaser 4, Preact menus (the owner asked for the best way; `ARCHITECTURE.md` says why) | 14 Dec 2026 |
| Art: a mix. Code-drawn in the demo's style; key characters, story panels, logo and thumbnail by hand | 14 Dec 2026 |
| Opus plans, Sonnet codes with Opus as advisor, Haiku does small jobs; locally in Claude Code | 14 Dec 2026 |
| The sports are redesigned for depth, variety and a reason to keep going (the owner found them too simple, samey, with no pull) | 14 Dec 2026 |
| Clothes are looks only; power comes from the skill tree; wild gear changes a sport but stays out of career events | 14 Dec 2026 |
| Easter egg gear in the game's own designs, not lookalikes of other games' or films' characters | 14 Dec 2026 |
| VERSUS after launch | 14 Dec 2026 |
| An addictive, quick-hit game that earns from ads | 14 Dec 2026 |
| Ships to Google Play, the App Store and the web, from one code base: Phaser 4 + Capacitor | 14 Dec 2026 |
| No download size limit for now | 14 Dec 2026 |
| The first release holds everything in the plan, on CrazyGames, Google Play and the App Store at once | 17 Dec 2026 |
| The owner playtests 2 to 5 hours a week; the budget is under $25 a month | 17 Dec 2026 |

### Open

| Decision | Recommendation | Needed by |
| --- | --- | --- |
| The pillars (`GAME-DESIGN.md` 2) | Confirm as written | M2 |
| Keeping wild gear | 3 rewarded ads or 1,500 bread | M8 |
| How strong idle is | The dojo earns a tenth of what playing earns in the same time; 8 hours away at most | M7 |
| The name | Keep "Duck Dunk Diving", or a name for a game of many sports. The name and thumbnail decide how often players click | M10 |
| Play stats | ByteBrew (built in the demo) or CrazyGames' numbers only | M10 |
| The online server | Colyseus or Cloudflare Durable Objects | M11 |
| The ad network on phones | AppLovin MAX or AdMob, through a Capacitor plugin | M10 |
| Who the game is for | 13 and up: games for children have strict ad rules on both stores | M7 |
| A paid "no ads" | Offer it on phones: it removes midgame ads and banners; rewarded ads stay | M10 |
| A `main` branch | Make `main` the default branch | M0 |

## The demo today

| | |
| --- | --- |
| Sports | DIVE, SWIM, BIKE, WRESTLE and RACE: endless score runs, one timing skill each |
| World | 4 dojos with rivals and coaches; levels, difficulties, 23 items, daily rewards |
| Code | About 9,100 lines of plain JavaScript and Python, no build step; art drawn by Python scripts |
| Tests | Robot play-tests pass; the meta test has a check that fails about 1 run in 5 |
| CrazyGames | SDK v3, ads, cloud save; not submitted |

Its README describes it fully. Its own earlier plans are in this file's Git history.

# Legacy robots and probes: the remake's balance yardstick

These scripts drive the **current game** (this repo's `index.html` and `src/`) in a headless
browser and print numbers: how far a robot player gets, what ends each run, how hard each
difficulty is. The remake has to reproduce those numbers within tolerance (see
`handoff/PLAN.md`, section "Parity"). They were written while the game was being extended and
are kept here so they are not lost with the machine they were made on.

They only work against the current ("legacy") build, because they use its `D.debug` test hook
(`D.debug.step(seconds)` plays the game in fixed steps, so a whole run takes a moment).

## Setup

- Node 18 or newer and Playwright. The repo has no `package.json`, so from the repo root:
  `npm i playwright && npx playwright install chromium`
- Python 3 with Pillow, only for `shots/*.py`.
- Run from anywhere. Each script finds the repo root from its own location. To point one at
  another copy of the game (for example a frozen snapshot), set `DUCK_ROOT=/path/to/copy`.
- Each script starts its own small static server and its own headless browser, and stops them
  at the end.

## The scripts

Robot players. Each prints one line per difficulty (0 = NORMAL ... 4 = LEGEND).

| Script | What it measures | Arguments (defaults) |
| --- | --- | --- |
| `sloppy_dive.js` | Dive: a robot that aims `AIM` px off and lets go up to `LATE` s late. Score median and mean, runs that scored 0, what ended each run. | `RUNS AIM LATE` (30 40 0.05) |
| `sloppy_swim.js` | Swim: a robot that sees `LAG` frames late and aims up to `NOISE`/2 off the bread, on the old pool and the new one. | `RUNS LAG NOISE` (12 6 40) |
| `sloppy_tiers.js` | The same swimmer, on each difficulty. | `RUNS LAG NOISE` (12 6 40) |
| `sloppy_wrestle.js` | Wrestle: a robot with a person's reaction time, in game time. | `RUNS REACT_MIN REACT_MAX [TIERS]` (20 ...) |
| `bike/stall3.js` | Bike: plays the lesson fast, many runs, and reports stalls and what ended each run. `stall.js`, `stall2.js`, `stall3.js` are successive versions of one script; use `stall3.js`. | `RUNS TIER FLIP ERR` (20 0 0.3 0.12) |
| `bike/box_diag.js` | `stall3.js` plus a record of every box smash (when after landing, and from where). | same |
| `bike/nohop.js` | Holds GO and never hops, on LEGEND: how long until a box or tire ends it. | `[RUNS]` (10) |

Probes. They check one thing and print what they found.

| Script | What it checks |
| --- | --- |
| `probe_tiers.js [OUTDIR]` | The five difficulties, the skill gained at each, and what ends each run. |
| `probe_extras.js` | Moments the robots rarely meet, forced: a gull in the way, a bounce off the ball, a trick shot, a wrestling grab while dug in, a grab dodged. |
| `probe_race.js` | Race day's swim leg gets only the old junk (no fish, jellies, anchors, vents or rings), however far it goes. |
| `ball_lock.js` | The duck must not get stuck bouncing on the beach ball. |
| `dive_lock.js`, `dive_stuck.js` | Diagnostics for a dive that never ends (same arguments as `sloppy_dive.js`; `dive_stuck.js` also dumps the duck). |
| `bike/reach.js`, `bike/land.js` | Pure arithmetic, no browser: after a smash, can a hop at the ramp's top still make the gap, and where he lands on the next roof. The numbers are copied from `src/games/bike.js` by hand; if the bike's constants change, edit these too. |

Pictures (visual baselines for the remake). `OUTDIR` is created if it is missing.

| Script | What it makes |
| --- | --- |
| `shots/shots.js OUTDIR SIZES 'name::js;;name2::js'` | Screenshots after running a snippet in the page, at sizes like `1280x720,390x844`. |
| `shots/shots_panels.js OUTDIR` | The how-to page of every game and the stats page, at a desktop and a phone size. |
| `shots/pages.js OUTDIR`, `shots/wpages.js OUTDIR` | Shop, stats and how-to with a save that has raced (`pages.js`) or wrestled (`wpages.js`). |
| `shots/flash_check.js [OUTDIR]` | The game-over panel in real time: the skill counting up, the level bar's gold flash. |
| `shots/sheet.py OUT.png H img...` | Puts screenshots side by side at height `H`. |
| `shots/frames.py OUT name...` | A contact sheet of named sprite frames, with their anchor points. |

## Numbers reported so far

Earlier reports gave these robot results (small samples; the exact arguments were not written
down, so treat them as rough). Milestone 0 of the plan re-measures every cell with at least 200
runs and stores the exact command line next to each number.

- Dive, dunks per run, NORMAL to LEGEND: less accurate robot 14 / 11 / 7 / 5 / 5; accurate robot 26 / 23 / 15 / 12 / 9.
- Wrestle, rivals beaten with human-like reactions: 9.6 / 8.8 / 7.7 / 6.9 / 5.5.
- Swim, things passed (median): 41 / 36 / 37 / 30 / 23.
- Race day: won in about 36 s by the standard robot.
- Bike: a near-perfect robot was still going after 90 s on HARD and ended at 15 and 22 roofs on LEGEND.

## Not copied on purpose

- The "before" snapshots of old source files, and the developer panel's smoke test (it reads the
  developer passphrase, which must never be committed).

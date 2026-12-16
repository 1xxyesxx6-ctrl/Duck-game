# Duck Dunk Diving

A game of quick one-button sports (dive, swim, bike, wrestle, and a triathlon race) about a duck training at a
run-down dojo, for the web (CrazyGames), Google Play and the App Store. This repository holds the old demo, the plan,
and the game, built task by task.

The rulebook below holds every rule, the structure, the code style and the GitHub workflow. Follow it.

@RULEBOOK.md

## Read when a task needs it

- `PLAN.md`: the remake in short, the decisions, the milestones.
- `docs/BUILD-PLAN.md`: the tasks, in order, by id (M2.1, ...).
- `docs/GAME-DESIGN.md`: what the game is. The section a task names is its spec.
- `docs/ARCHITECTURE.md`: how it's built. Follow it; change it only in a planned task.
- `docs/ART-GUIDE.md`: the look and the art pipeline.

Read the sections a task names, not every document every time. Before task M0.1 moves the demo into `demo/`, its
files are at the repository root: `index.html`, `src/`, `assets/`, `tools/`.

## Commands (in `game/`, from M0.2)

- `npm run dev`: play it locally.
- `npm run lint`, `npm run typecheck`, `npm test`: before every push.
- `npm run e2e`: the browser tests.
- `npm run balance`: bots play every event and print star rates.
- `npm run art`: rebuild the atlases (needs Python 3, Pillow, NumPy).
- `npm run build`: a release build.
- `npx cap sync`, then `npx cap open android`: the phone app (from M0.5).

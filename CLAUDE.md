# Duck Dunk Diving

A web game of quick one-button sports (dive, swim, bike, wrestle, and a triathlon race) about a duck training at a
run-down dojo, made for CrazyGames. The repository holds a playable **demo** and the plan for a full **remake**,
which is built here, task by task.

## Read first

- `PLAN.md`: the remake in short, the decisions, the milestones.
- `docs/BUILD-PLAN.md`: the tasks, in order. Work on one task at a time, by its id (M2.1, ...).
- `docs/GAME-DESIGN.md`: what the game is. The section a task names is its spec.
- `docs/ARCHITECTURE.md`: how it's built. Follow it; change it only in a planned task.
- `docs/ART-GUIDE.md`: the look and the art pipeline.

Read the sections a task names, not every document every time.

## Models and roles

- **Plan mode runs on Opus, building runs on Sonnet** (the `opusplan` model). Tasks tagged **plan first** start in
  plan mode.
- **Consult the advisor (Opus)** before choosing an approach on any task tagged **ask the advisor**; when a test fails
  twice for a reason you don't understand; and before changing the save's shape, a data table's shape or the
  `SportRules` contract.
- **Hand small, mechanical jobs to the `haiku-helper` agent**: moving or renaming files, data rows a task spells out,
  docs and ticks in the build plan, running the checks and summing up failures, re-packing art.
- Design questions the documents don't answer go to the owner. Don't invent game design silently: propose it, and write
  the answer into `GAME-DESIGN.md`.

## Working with the owner

- **Be brutally honest.** If an idea is objectively bad, say so and say what to do instead, even when the owner
  suggested it. Never agree just to agree.
- Keep replies brief and factual. Ask before adding limits or writing big documents.

## Where things are

- `demo/`: the demo, a reference only. **Never edit it** after task M0.1 moves it there. (Before M0.1 its files are at
  the repository root: `index.html`, `src/`, `assets/`, `tools/`.)
- `game/`: the remake (Vite, TypeScript, Phaser 4, Preact, Capacitor). Created in M0.2.
- `art/`: the Python art kit, hand-drawn PNGs, and `pack.py`, which builds the game's atlases.
- `docs/playtests/`: playtest notes.

## Commands (in `game/`, from M0.2)

- `npm run dev`: play it locally.
- `npm run lint`, `npm run typecheck`, `npm test`: run before every commit.
- `npm run e2e`: the browser tests, when screens change.
- `npm run balance`: bots play every event and print star rates.
- `npm run art`: rebuild the atlases (needs Python 3, Pillow, NumPy).
- `npm run build`: a release build.
- `npx cap sync`, then `npx cap open android`: the phone app (from M0.5).

## Rules

1. **Rules and systems are pure.** `game/src/sports/*/rules.ts`, `game/src/sports/common/` and `game/src/systems/`
   never import Phaser, Preact or browser globals, and never use `Math.random`, `Date` or `performance.now`. Random
   numbers come from `core/random.ts`; time comes in as `now`.
2. **Sports step at a fixed 1/60 s** and are deterministic: same seed and presses, same result.
3. **The view never decides** what the rules decide; it draws state and reacts to `state.events`.
4. **Numbers live in data**: a sport's in its `tune.ts`, everything else in `game/src/data/`.
5. **Text lives in `data/strings.ts`**, by key.
6. **The save:** any change to its shape bumps the version and adds a migration with a test.
7. **Ids are forever:** never rename or reuse an id a save may hold.
8. **Files stay under about 400 lines.**
9. **This is Phaser 4, not Phaser 3.** Check an API in `node_modules/phaser/types` before using it.
10. **Original designs only:** no lookalikes of other games' or films' characters, logos or items.
11. **Ads:** only through `platform/`; a rewarded ad is the player's choice and gives exactly what it says; nothing
    needed to progress sits behind an ad.

## Done means

- Lint, typecheck and unit tests pass; browser tests pass if screens changed.
- The task's "done when" in the build plan holds.
- The task is ticked in `docs/BUILD-PLAN.md` in the same commit.
- If the work changed what a document says, the document is updated too.

## Git

- One commit per task; the message starts with the task id: `M2.1 DIVE rules`.
- Commit on the current branch; don't push or open pull requests unless the owner asks.

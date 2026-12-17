# Duck Dunk Diving: the rulebook

The one page every person and agent follows to build the game in this GitHub repository: rules, structure, code,
workflow, and how GitHub runs it. It wins over every other document. To change a rule here, change it in its own PR.

## 1. Working rules

- **Be brutally honest.** If an idea is objectively bad, say so and say what to do instead, even when the owner
  suggested it. Never agree just to agree.
- **Brief and factual.** Ask before adding limits or writing big documents.
- **Design questions go to the owner.** Don't invent game design silently: propose it, and write the answer into
  `docs/GAME-DESIGN.md`.
- **One task, one branch, one PR.** A task has an id (`M3.1`) in `docs/BUILD-PLAN.md` and a GitHub issue.
- **Fun is checked by the owner, not by agents.** Agents make it work. The owner plays the preview and says what's
  wrong.

## 2. Who does what

| Who | Does |
| --- | --- |
| **Opus** | Plans (plan mode, `opusplan`), splits milestones into issues, reviews PRs, is Sonnet's advisor |
| **Sonnet** | Builds tasks, writes tests, fixes CI |
| **Haiku** (`haiku-helper`) | Moves files, data rows a task spells out, docs, plan ticks, runs checks, re-packs art |
| **Claude on GitHub** | `@claude` in an issue or PR: builds the issue, answers review comments, reviews PRs |
| **The owner** | Decides, plays every preview, draws the hand-drawn art, holds the store accounts and keys |

- **Ask the advisor (Opus)** before tasks tagged `ask-advisor`, when a test fails twice for a reason you don't
  understand, and before changing the save's shape, a data table's shape or the `SportRules` contract.
- Tasks tagged `plan-first` start in plan mode, and the plan is posted on the issue before any code.

## 3. The repository

```
RULEBOOK.md  PLAN.md  CLAUDE.md      this page, the plan, Claude Code's entry point
.github/                             workflows, issue forms, PR template, labels, dependabot
.claude/                             agents and settings
docs/                                GAME-DESIGN, ARCHITECTURE, BUILD-PLAN, ART-GUIDE, HANDOFF, playtests/
demo/                                the old demo. A reference only: never edited after M0.1
art/  kit/ hand/ pack.py             Python art kit, hand-drawn PNGs, the atlas packer
game/                                the game: Vite, TypeScript, Phaser 4, Preact, Capacitor
  src/core/                          fixed-step loop, seeded random, input, events, maths
  src/data/                          content tables, one file per area; strings/ one file per area
  src/state/                         the state, the save, migrations
  src/systems/                       career, progression, skills, dojo, daily, wild gear, economy (pure)
  src/sports/common/                 the SportRules contract, combo, stages, results, modifiers
  src/sports/<sport>/                rules.ts bot.ts view.ts tune.ts strings.ts (dive swim bike wrestle race)
  src/scenes/  src/ui/               Phaser scenes; Preact menus and HUD
  src/audio/  src/platform/  src/analytics/
  tests/unit/ tests/sports/ tests/e2e/
  tools/balance.ts                   bots play every event, print star rates
  android/  ios/                     Capacitor projects (from M0.5)
server/                              later: ghost fights or online play
```

## 4. Code rules

1. **Rules and systems are pure.** `sports/*/rules.ts`, `sports/common/` and `systems/` never import Phaser, Preact or
   browser globals, and never use `Math.random`, `Date` or `performance.now`. Random numbers come from
   `core/random.ts`; time comes in as `now`. Lint enforces it.
2. **Sports step at a fixed 1/60 s** and are deterministic: same seed and presses, same result.
3. **The view never decides** what the rules decide; it draws state and reacts to `state.events`.
4. **Numbers live in data:** a sport's in its `tune.ts`, everything else in `game/src/data/`.
5. **Text lives in strings files, by key:** a sport's in its `strings.ts`, the rest in `data/strings/<area>.ts`.
6. **The save:** any change to its shape bumps the version and adds a migration with a test.
7. **Ids are forever:** never rename or reuse an id a save may hold.
8. **Files stay under about 400 lines;** functions under about 60.
9. **This is Phaser 4, not Phaser 3.** Check an API in `node_modules/phaser/types` before using it.
10. **Original designs only:** no lookalikes of other games' or films' characters, logos or items.
11. **Ads only through `platform/`.** A rewarded ad is the player's choice and gives exactly what it says. Nothing
    needed to progress sits behind an ad.
12. **TypeScript strict.** No `any`, no `@ts-ignore`, no non-null `!` without a comment saying why.
13. **Named exports only;** no default exports, no barrel `index.ts` files.
14. **Imports point down:** `ui`/`scenes` → `systems`/`sports` → `core`/`data`. Never upward. Lint enforces it.
15. **No new dependency** without a line in the PR saying why. Versions are pinned exactly.
16. **No dead code, no commented-out code, no `console.log`** in a merged PR. Use `core/log.ts`.

## 5. Names

| Thing | Style | Example |
| --- | --- | --- |
| Files and folders | kebab-case | `skill-tree.tsx`, `wild-gear.ts` |
| Types and components | PascalCase | `RunResult`, `CareerMap` |
| Functions and variables | camelCase | `collectDojo`, `breathLeft` |
| Ids in data and saves | snake_case | `dive_p1_e1`, `space_suit` |
| Branches, commits, PRs | the task id first | `task/M3.1-swim-rules`, `M3.1 SWIM rules` |

## 6. A sport

Every sport is a folder with the same five files and implements one contract (`docs/ARCHITECTURE.md` 4):

```ts
interface SportRules<Config, State> {
  init(config: Config, seed: number): State;   // the event's or endless run's settings
  step(state: State, buttons: Buttons): void;  // one tick, 1/60 s; pushes to state.events
  result(state: State): RunResult | null;      // null while the run goes on
}
```

- `rules.ts`: the sport. `bot.ts`: a player at a skill from 0 to 1, for balance and tests. `view.ts`: Phaser drawing
  and effects. `tune.ts`: every number. `strings.ts`: every word.
- A sport is done when the sport checklist in `docs/BUILD-PLAN.md` holds, and the owner says it's fun.

## 7. Tests and checks

| Check | Command | Runs |
| --- | --- | --- |
| Lint and format | `npm run lint` | every PR |
| Types | `npm run typecheck` | every PR |
| Unit, rules, determinism | `npm test` | every PR |
| Balance: bots play every event | `npm run balance` | every PR; star rates go in the PR's summary |
| Browser, at 1280×720 and 390×844 | `npm run e2e` | every PR |
| Build | `npm run build` | every PR |

- **Determinism test for every sport:** 1,000 seeded runs, run twice, identical results.
- **A bug fix starts with a test** that fails without the fix.
- **Never** skip, delete or loosen a test to get green. Fix the code, or ask the owner.

## 8. How a task flows

1. **Issue.** Opus opens one issue per task from `docs/BUILD-PLAN.md`: title `M3.1 SWIM rules`, the spec section,
   "done when", and labels. Issues are the task list; the build plan is the spec.
2. **Branch.** `task/M3.1-swim-rules`, from `main`. Locally: `claude --worktree M3.1-swim-rules`. On GitHub: comment
   `@claude implement this issue`. In the cloud: a Claude Code on the web session.
3. **Build.** Small commits; each message starts with the task id. Run lint, typecheck and tests before pushing.
4. **PR.** Title `M3.1 SWIM rules`, body `Closes #<issue>`, the template filled in, the build plan line ticked.
5. **CI.** Every check in section 7 must pass. The PR gets a playable preview link and an Android test build.
6. **Review.** Claude reviews the code when asked. The owner plays the preview when the PR changes how the game plays or looks.
7. **Merge.** Squash-merge into `main`. The branch is deleted, the issue closes, and `main` deploys the playtest build.

## 9. Parallel agents (swarms)

- **One agent until DIVE is fun (M0 to M2).** The core and the first sport set every pattern; parallel work there
  multiplies mistakes.
- **From M3, agents run in parallel lanes,** each on its own issue, branch and worktree:
  - one lane per sport (its folder only);
  - art (`art/`), data rows (`game/src/data/`), menus (`game/src/ui/`), platform and stores (`platform/`, CI);
  - docs and checks (Haiku).
- **Shared files are hot spots:** `state/` (the save), `sports/common/`, `core/`, `package.json`. Only one open PR may
  change each at a time; its issue carries the `hot-file` label. Every other lane waits or rebases.
- **No agent merges its own PR.** CI and a review merge it.
- **Rebase on `main` before asking for review.** Never force-push someone else's branch.
- **Every lane shares one plan's usage limit.** More lanes hit it sooner; they don't build more per week.

## 10. GitHub setup (task M0.4)

- **Default branch `main`,** protected by a ruleset: PRs only, every CI check green, linear history, no force-push.
- **Workflows** in `.github/workflows/`:
  - `ci.yml`, on every PR: the checks in section 7; star rates and bundle size in the job summary.
  - `preview.yml`, on every PR: the web build to GitHub Pages at `/pr/<number>/`, linked in a PR comment.
  - `deploy.yml`, on `main`: the playtest build to GitHub Pages at `/`.
  - `android.yml`, on every PR and on `main`: a debug APK as a downloadable artifact.
  - `release.yml`, on a `v*` tag: the CrazyGames zip, a signed Android app bundle to Google Play's internal test
    track, the iOS build to TestFlight (macOS runner), all attached to a GitHub release.
  - `claude.yml`: `anthropics/claude-code-action@v1`, answering `@claude` in issues and PRs.
  - `claude-review.yml`: Claude reviews a PR when asked (`@claude review`), not every PR: reviews spend the limit.
  - Set up the Claude workflows with `/install-github-app` in Claude Code.
- **Labels:** `M0` … `M11`; `size:S|M|L`; `plan-first`, `ask-advisor`, `hot-file`; `lane:dive|swim|bike|wrestle|
  race|core|systems|ui|art|data|platform|docs`; `bug`, `playtest`, `owner-decides`.
- **Milestones** M0 to M11, the same as `PLAN.md`. A **Projects board** with Todo, In progress, In review, Done.
- **Issue forms:** Task, Bug (steps, expected, seen, device), Playtest (from `docs/playtests/TEMPLATE.md`), Idea.
- **PR template:** task id, what changed, how it was tested, star rates if a sport changed, screenshots if screens
  changed, `Closes #`.
- **Dependabot** weekly for npm and Actions, Phaser major versions ignored.
- **Secrets** (Settings → Secrets → Actions): `CLAUDE_CODE_OAUTH_TOKEN` (your plan, not paid API), the Android keystore
  and its passwords, the Google Play service account, the App Store Connect API key. Ad unit ids go in
  `game/src/data/ads.ts`; they're not secret.

## 11. Releases

- **Versions:** `v0.<milestone>.<n>` until launch, then `v1.0.0`. Every release is a tag on `main` and a GitHub
  release with notes written from the merged PRs.
- **Web:** the zip from `release.yml`, uploaded to CrazyGames by the owner.
- **Android:** internal test track first, then closed test, then production. Bump `versionCode` every release.
- **iOS:** TestFlight first, then the App Store. GitHub's macOS runners build it, so no Mac is required; one helps for
  debugging.
- **A release never ships with a failing check,** a debug flag on, or test ad ids.

## 12. Art and sound

- The look, palette and pipeline are in `docs/ART-GUIDE.md`. Code-drawn sprites come from `art/kit/`; hand-drawn PNGs
  go in `art/hand/` at 2× size.
- `npm run art` rebuilds the atlases. Generated atlases are committed, so CI doesn't need Python.
- Sound effects are synthesised in code. Music is licensed for commercial use or made for the game; its licence goes
  in `game/public/assets/music/LICENSES.md`.

## 13. Never in the repository

- Keys, keystores, passwords, tokens, `.env` files, store credentials. They live in GitHub secrets.
- Art, music, fonts or code you don't have the right to use.
- Anything a player's save could hold that identifies them.
- Large raw files (videos, PSDs): keep them outside the repo.

## 14. Done means

- Every check in section 7 passes in CI.
- The task's "done when" in `docs/BUILD-PLAN.md` holds, and its line is ticked.
- Any document the work changed is updated in the same PR.
- The PR is squash-merged into `main` and its issue is closed.
- For a sport or a screen: the owner has played the preview.

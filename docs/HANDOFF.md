# Duck Dunk Diving: taking the project to your PC

How to move the plan, the outline and the demo from this cloud session to Claude Code on your own computer, and set it
up so Opus plans, Sonnet writes the code (asking Opus when it's stuck), and Haiku does the small jobs.

## 1. What the handoff holds

Everything is in the GitHub repository, on the branch `claude/sweet-darwin-f00x2w`:

| File | What it is |
| --- | --- |
| `PLAN.md` | Start here: the remake in short, the decisions, the milestones |
| `docs/GAME-DESIGN.md` | What the game is: every sport, system and number |
| `docs/ARCHITECTURE.md` | How it's built |
| `docs/BUILD-PLAN.md` | Every task, in order, with who does it and when it's done |
| `docs/ART-GUIDE.md` | The look, the colours, what's drawn by code and by hand |
| `docs/HANDOFF.md` | This file |
| `docs/playtests/TEMPLATE.md` | Notes for each playtest |
| `docs/handoff/claude-settings.json` | The model settings, to copy into place (step 4) |
| `CLAUDE.md` | Claude Code's instructions for this project |
| `.claude/agents/haiku-helper.md` | The Haiku agent for small jobs |
| The demo | `index.html`, `src/`, `assets/`, `tools/`: the game so far. Task M0.1 moves it into `demo/` |

## 2. Get it

Either:

- **With Git:** `git clone https://github.com/1xxyesxx6-ctrl/Duck-game.git`, then in that folder
  `git checkout claude/sweet-darwin-f00x2w`.
- **As a download:** on GitHub, open the repository, switch to the branch `claude/sweet-darwin-f00x2w`, then
  **Code > Download ZIP**, and unzip it.

Git is better: Claude Code commits each task, and you can push back to GitHub.

## 3. Install

1. **Git.**
2. **Node.js**, the current LTS version.
3. **Python 3** and the art kit's two libraries: `pip install pillow numpy`.
4. **Claude Code**, from Anthropic's install page, and sign in. The advisor (step 4) works with an Anthropic account
   or API key; it does not work through Amazon Bedrock, Google Cloud's Agent Platform or Microsoft Foundry.
5. For the phone apps (from M0.5): **Android Studio**. The iPhone app builds on GitHub's macOS runners; a Mac
   with **Xcode** helps for debugging.
6. Optional, to run the demo's tests: `npm install playwright` in the demo's folder.

## 4. Set up the models

In the project folder, copy `docs/handoff/claude-settings.json` to `.claude/settings.json`. It holds:

```json
{
  "model": "opusplan",
  "advisorModel": "opus"
}
```

- **`opusplan`** uses Opus in plan mode and Sonnet when it writes code.
- **`advisorModel: opus`** lets Sonnet consult Opus at hard moments: before choosing an approach, when errors repeat,
  before saying it's done. Opus sees the whole conversation. This is an experimental Claude Code feature; advisor use
  counts toward your plan's limits.
- **The Haiku agent** is already in `.claude/agents/haiku-helper.md`.

Instead of the file, you can type `/model opusplan` and `/advisor opus` in Claude Code; those save to your user
settings, for every project.

**Check it:** start `claude` in the project folder. `/model` should show opusplan, `/advisor` should show opus, and
`/agents` should list haiku-helper.

## 5. How a working session goes

- **Plan mode** (press Shift+Tab until it says plan mode): Opus plans. Use it for every task tagged **plan first** in
  the build plan, and for reviews.
- **Accept the plan:** Claude switches to Sonnet and builds it.
- **Hard spots:** Sonnet asks the advisor on its own; you can also write "consult the advisor before you continue".
- **Small jobs:** "use haiku-helper to ..." (moving files, adding data rows, running the checks).

Prompts to start with:

1. `Read PLAN.md, CLAUDE.md and docs/BUILD-PLAN.md. Then use haiku-helper to do M0.1.`
2. In plan mode: `Plan task M0.2 from docs/BUILD-PLAN.md.` Accept, and it builds it.
3. Each task after that: `Do task M1.1 from docs/BUILD-PLAN.md. Follow CLAUDE.md.` (in plan mode for **plan first**
   tasks).
4. At the end of a milestone, in plan mode: `Review milestone M2 against docs/BUILD-PLAN.md and docs/GAME-DESIGN.md.
   List what's missing or wrong as new tasks in the build plan.`

Start a new Claude Code conversation (`/clear`) between tasks, so each starts with a clean context; the docs carry
everything over.

## 6. Playtests

At each gate (after M2, M5, M7, M9 and M10):

1. `npm run build`, then share it: `npm run preview` on your home network, or upload the `dist` folder to an unlisted
   page on a game host such as itch.io.
2. Watch 3 to 5 people play without helping them. Write notes in `docs/playtests/` from the template.
3. In plan mode: `Read the newest playtest notes and turn them into tasks in docs/BUILD-PLAN.md.`

## 7. Coming back to the cloud

Push your branch to GitHub (`git push`). A Claude session on the web can then read the newest plan and code from it.

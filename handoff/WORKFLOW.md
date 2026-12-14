# Workflow: who does what, and how work moves

Draft 1, written 2026-12-14. Roles are named here; which model plays each role is set on the
PC (in the agent files and the session's model setting), not written in this repository.

## 1. Roles

| Role | Runs as | Does | Never does |
| --- | --- | --- | --- |
| Planner | The deepest-reasoning model, in plan mode, in its own session | Milestone plans, task cards, architecture decisions, gate reviews, adversarial review of risky diffs | Bulk coding |
| Builder | The main coding session, one task card per session | Implements a card, runs the checks, commits, asks the Advisor when a trigger fires, hands mechanical work to the Helper | Changes the plan, an ADR, a tolerance, the save format, the event schema or a balance constant on its own |
| Advisor | A read-only subagent at the Planner's depth, called by the Builder | Answers hard questions: unclear specs, design trade-offs, review of a tricky diff, root cause after two failed fixes. Replies with a decision, the reason, the risks and what to test | Edits files, runs anything that changes state |
| Helper | A subagent on the lightest model | Mechanical work: renames and moves, formatting, copying data tables with a verifier, extracting strings, test fixtures, shrinking long test output to 20 lines, doc touch-ups | Decisions; anything in `sim/` rules or balance |

Helper work is always checked by a script or the test suite, never trusted.

## 2. The loop

1. **Start of a milestone (Planner).** Reads `PLAN.md`, `STATE.md` and the last gate report. Writes
   the milestone's task cards into `handoff/cards/`, sets exit checks, updates `STATE.md`.
2. **Each card (Builder).** One card per session, starting from a clean context. Reads the card
   and the files it names, nothing else unless it must. Works until the card's checks pass, then
   updates the card status and `STATE.md`, commits, and ends the session.
3. **Gate (Planner).** Reads the diff summary, the test report and the parity report. Records go
   or a fix list in `DECISIONS.md`. Risky cards get a Planner review before the next one starts:
   save format, `core/` interfaces, ads, privacy, balance constants.

`STATE.md` is the memory between sessions: current milestone, cards done, open questions, the date
and result of the last baseline run. A fresh session needs nothing else to pick up.

## 3. Task card template

```
# CARD M1-03: Dive rules, charge and leap
Status: todo | doing | review | done
Builder asks the Advisor on: E3 (any tuning constant)

Goal: one sentence.
Read first (at most 6): src/core/events.ts, src/data/dive.ts, legacy/src/games/dive.js lines 40-210
Touch: src/sim/dive/charge.ts, src/sim/dive/charge.test.ts
Do not touch: src/core/*, anything under legacy/
Contract: exported types and function signatures, written out
Legacy notes: the legacy file and lines this card is ported from, and quirks to keep
Acceptance: named tests; the robot cell and band; the trajectory values
Escalate if: ambiguity in ..., or the card needs more than 6 files
```

Done means: `npm run check` is green (types, lint, unit, quick sim set); the card's parity cells are
inside their bands; no new console errors in the end-to-end run; the folder README is updated; the
card and `STATE.md` are updated; the commit message names the card.

## 4. When the Builder must ask the Advisor

| Trigger | Example |
| --- | --- |
| E1 The card can be read two ways that play differently | "does the hop keep its speed after a smash?" |
| E2 A public interface changes: `core/` or `data/` types, the save, the event schema | adding a field to the save |
| E3 Any balance constant or tolerance would change; never loosen a tolerance to get green | gravity, tier tables, band widths |
| E4 Ads, privacy, consent, portal rules, anything about players' data | when a mid-game ad may appear |
| E5 Two failed attempts at the same bug | the two-strike rule |
| E6 The remake would behave differently from the legacy | any deviation from parity |
| E7 The card needs more than about 6 files, or the Builder is reading half the repo | stop and ask for a split |
| E8 A speed cliff or a replay mismatch with no obvious cause | hashes differ between Node and Chromium |

How to ask (the Advisor starts with an empty context, so the question must stand alone):

```
QUESTION: one sentence.
CONTEXT: at most 15 lines; paste the code, not a path.
TRIED / OPTIONS: at most 3.
NEED: a decision | a review of this diff | a root cause
```

The Advisor answers in at most 300 words: DECISION, WHY (5 lines), RISKS, WHAT TO TEST. For E1 to
E6 the Builder then adds a line to `DECISIONS.md`.

## 5. Change control

- Only a Planner or an Advisor ruling changes: an ADR, `tolerances.json`, `data/tuning.ts`, the
  save version, the event schema, a parity deviation.
- Every balance change comes with a before and after robot table in the commit message.
- `baselines/legacy.json` is never edited by hand; `baselines/remake.json` is regenerated at gates.

## 6. Keeping cost sensible

- The Planner and the Advisor are the expensive roles: use them for decisions and reviews, not for
  typing code. Give the Advisor excerpts, not whole files, and batch questions.
- End a session at the card boundary instead of letting its context grow.
- Run the long robot suites in CI or overnight, not in a chat.
- Let the Helper shrink logs before they reach the Builder.

## 7. Setting up the PC

1. Install Node (current LTS), git, Claude Code, and Python 3 with Pillow (only for the art tools).
   The scripts in this repository assume a bash-like shell, so on Windows check which shell Claude
   Code uses.
2. Create the new private repository. Add `legacy/` (from the handoff package), `handoff/` and a
   short `CLAUDE.md` (under 100 lines: the architecture rules from `PLAN.md` section 5 and the card
   loop above).
3. Create two agent files in `.claude/agents/`:
   - `advisor`: read-only tools only (no editing, no shell that changes state, and leave out the
     tool that starts further subagents, so that one question cannot fan out); the description
     says when to call it (the triggers in section 4); it runs on the deepest model.
   - `helper`: file editing and shell tools, with a description that limits it to the Helper jobs
     in section 1; it runs on the lightest model.
4. Pick models per session: planning sessions use the deepest model with plan mode; building
   sessions use the coding model and no plan mode unless the card says "plan first". The exact
   model lines are in the setup message from the cloud session and in the handoff package.
5. Permissions and hooks: allow `npm run *` and read-only git commands plus add and commit; deny
   force-push and deleting outside the repository; add a pre-commit hook that runs `npm run check`.
6. Check each setting against Claude Code's current documentation on your machine (`/help`,
   `/agents`); settings move between versions.

## 8. First session on the PC (Planner)

Start a planning session in the new repository and paste:

```
Read handoff/README.md, PLAN.md and WORKFLOW.md. You are the Planner.
1. Critique the plan adversarially: what is wrong, missing, or too big? Quote the section.
2. Walk me through decisions D1 to D9 one at a time with your recommendation.
3. Write ADR-001 to ADR-006 into handoff/DECISIONS.md.
4. Write the M0 task cards into handoff/cards/ and set STATE.md.
Do not write game code.
```

## 9. The handoff package (built later, when asked)

`README_FIRST.md` (ten steps to start), `PLAN.md`, `WORKFLOW.md`, `DECISIONS.md`, a generated
`OUTLINE.md` (file map, content tables, save schema, event schema, asset map; produced from the
code with a verifier so it is exact), starter `.claude/` files with the model lines filled in, the
game at a pinned commit plus the published files, a pointer to the untouched original (`a65c1a5`),
the robots and baselines, and a sha256 list of everything. It contains no email address and no
passphrase.

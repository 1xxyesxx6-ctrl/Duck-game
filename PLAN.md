# Duck Dunk Diving: the plan

Written 14 December 2026. This is a plan only: nothing in it has been built yet.

**The direction:** build more before anyone outside plays it. Every part of the game is open to change: the story and
world, how the games play, progression and the economy, and the look. Every part can grow too: more sports, more
places, more items and gear, and new modes. CrazyGames comes after that. Play stats (ByteBrew) are decided later.

## Where it stands

| | |
| --- | --- |
| Games | DIVE, SWIM, BIKE, WRESTLE and RACE (swim, bike and dive in one run) |
| World | 4 dojos (OLD, HARBOR, NEON, GOLDEN), each with a race rival and a coach. A race win opens the next dojo |
| Progression | Levels per game (LV 10 at 450 points), 5 difficulties opened by level, 23 items: 10 help in one game, 5 bring more bread, the rest are for looks |
| Coming back | DAILY BREAD (7 steps), 3 daily goals a day |
| Story | An 11-panel intro comic before the first run, and a 5-panel ending after the first race win |
| Code | About 9,100 lines of plain JavaScript and Python, no build step. A game is one file that joins with `D.addGame({...})` |
| Art | Drawn by Python scripts (`tools/art_kit.py`, `tools/more_art.py`) into PNG sheets. The whole build is under 1 MB |
| Sound | Synthesised in the browser (`src/engine.js`): effects and a tune, no audio files |
| Tests | `tools/play_test.js` plays every game with robots: all pass. `tools/meta_test.js` has 102 checks: 4 runs of 5 passed, 1 failed once (a flaky check) |
| CrazyGames | SDK v3 loaded, rewarded and midgame ads wired, cloud save through the SDK. Not submitted yet |
| Play stats | Built (`src/track.js`, 23 events), off until ByteBrew keys are added |
| Git | Two branches on the same commit. The repository's default branch is `claude/hopeful-noether-r728lu`; there is no `main` |

## Phase 0: decide first

These settle what everything after them builds on. Each has a recommendation; none is decided yet.

| # | Decision | Recommendation | Why it matters |
| --- | --- | --- | --- |
| D1 | **What stays.** The game's pillars, the things no change may break | Keep: controls of one or two buttons, the flat MS Paint look, plain HTML/JS. Open to rewrite: the story | Every later phase checks its ideas against these |
| D2 | **The "original stays untouched" rule.** Today the original art sheets and `assets/manifest.js` stay byte-identical, and the OLD DOJO plays as the original did | Drop it. Commit `a65c1a5` keeps the original for good | Reworking the story, world and look means changing the original sheets |
| D3 | **The story for the new version.** One chapter (lose the kid, train, beat Robo-Duck) or several | Chapters, one per place, with the rich kid and Robo-Duck running through all of them | Places, rivals, coaches and the ending all hang off it |
| D4 | **How big this version is.** How many new sports, places and modes before it ships | 2 new sports, 2 to 3 new places, 1 item pack, 2 modes. Everything else waits for the version after | "Everything changes" with no cap never ships |
| D5 | **The first minute.** Today a new player sees the home screen, taps PLAY, then 11 comic panels (SKIP is there), then the dive lesson | Start in the dive at once; tell the story in short moments during play and after the first dunk | CrazyGames asks that new players land in gameplay immediately |
| D6 | **A `main` branch** | Make `main` the default branch, from the current commit | A `claude/...` branch as default is confusing |
| D7 | **Play stats** | Decided later, by Phase 7 at the latest | Agreed: not now |

## Phase 1: foundations

Small, dull and first, so the expansion doesn't fight the code.

| Task | Size | Notes |
| --- | --- | --- |
| Save version 3, with a move from version 2 | M | The progression rework will change what the save holds. Bread, items owned and dojos won should carry over. `fromV1` in `src/game.js` shows the pattern |
| Split `src/game.js` (973 lines) | M | Home, training, shop, stats, settings and the overlays into their own files, before more screens arrive |
| A "places" table that replaces the dojos table | S | A place: look, rival, coach, sports, race, prize, story chapter. Today's 4 dojos become its first 4 rows |
| A second art sheet | S | `more_art.py` writes into `more1.png` when `more0.png` is full. Keep sheets small for phones |
| Find and fix the flaky check in `meta_test.js` | S | It failed 1 run in 5; the failing check wasn't caught. Run it in a loop and log the failure |
| A checklist for a new sport | S | Game file, art, lesson, coach lines, daily goals, gear, play stats `end` values, a robot in `play_test.js`, an optional race leg. Write it down once and use it for every sport |

## Phase 2: story and world

The spine: places, rivals, coaches and the ending all come from it.

| Task | Size | Notes |
| --- | --- | --- |
| A story outline, chapter by chapter | S | Who the duck meets in each place, what he wins, what Robo-Duck and the rich kid do. One page |
| A town map that replaces the DOJOS list | L | Places on a drawn map of the town, opened one by one. The map is where the player sees how far they are |
| The new first minute (D5) | M | Open on the tower with the coach; the comic's beats become short moments in play |
| Chapter scenes | M | Short comic scenes when a place opens and when its race is won, drawn with `story.js`'s tools |
| A final chapter and a new ending | M | The last race and its ending replace today's ending after the first win |

## Phase 3: rework the five games

Rework the games already there before adding new ones, so new sports copy the better pattern. There are no player
numbers yet, so each game is judged by playing it (you, friends, and the robots) against the same checklist:

- **First 10 seconds.** Does a new player get it without reading?
- **A minute in.** Is there something new to see?
- **Fair losses.** Does every loss feel like the player's own fault?
- **Feel.** Sound, shake, sparkles and pauses on every hit and score.
- **On a phone.** Does it play well at 390x844, held upright?
- **Skill.** Is there something to master on LEGEND?

| Game | Size | Starting questions |
| --- | --- | --- |
| DIVE | M | Tricks in the air worth points? A choice of tower heights? |
| SWIM | M | Speed changes, or chasing something, not only dodging? |
| BIKE | M | Just reworked with GO and HOP; does it still fit D1's controls? |
| WRESTLE | M | More moves for the duck, not only the rivals? |
| RACE | M | Legs drawn from all the sports, new ones included, rather than always swim, bike and dive |

## Phase 4: progression and economy

| Task | Size | Notes |
| --- | --- | --- |
| One map of what opens when | S | Games (`need`), places (race wins), difficulties (level), items (price or a counter). Today these are four systems; see them on one page |
| An economy sheet | M | Bread a run brings in each game and difficulty, DAILY BREAD (20 to 120), goals (20 to 40, +50 for all), race prizes (25 to 100), prices (25 to 500). Work out how many days it takes to buy everything, and tune to a target |
| Levels that change how the duck plays | M | Already in the README's "still planned": a skill or move earned at certain levels in each game |
| Rework the coaches | S | Today a coach gives +50% skill in one game. Maybe a move or a perk instead |

## Phase 5: expand

| Area | Size | Candidates | Recommendation |
| --- | --- | --- | --- |
| New sports | L each | SKATE (a half-pipe, timed hops), ROW (taps in rhythm), SKYDIVE (hold to fall faster, let go to drift), SURF (ride the wave's top), CANNONBALL (the biggest splash) | Pick 2. Each goes through Phase 1's checklist |
| New places | M each | The beach, the sewer the duck fell into in the intro, the rich kid's mansion (its backdrop `st_mansion.png` exists already), Robo-Duck's lab for the final race | 2 to 3, each a story chapter |
| Items and gear | M | The README's planned item pack; gear sets that help more when worn together; one item per new sport | One pack, sized by the economy sheet |
| New modes | M each | An endless gauntlet (every sport back to back), a weekly challenge (the same seeded run for everyone that week), boss races against Robo-Duck, 2 players on one screen (left and right halves) | The gauntlet and the weekly challenge: both reuse the games and bring players back |

Leaderboards would suit the weekly challenge, but CrazyGames only gives them to games it selects. Check when the game is
on the platform.

## Phase 6: look and presentation

| Task | Size | Notes |
| --- | --- | --- |
| Home screen and menus | M | Rework them around the town map |
| Music | M | One tune per place. Synthesised like today, or real tracks: the build is under 1 MB of a 50 MB allowance |
| Sound pass | S | Every new sport and place |
| Phone layouts | M | Every new screen at 390x844 |
| Thumbnail and cover art | S | How often players click the thumbnail is one of the four numbers CrazyGames judges a new game by |

## Phase 7: get ready for CrazyGames

After the content. From CrazyGames' developer docs, as summarised by search results (the docs site itself was blocked
from this session, so check each against the live pages before submitting):

- **Basic Launch** comes first: a test with a limited audience for 7 to 21 days. It needs no CrazyGames SDK.
- **Full Launch** needs the SDK, a full QA review, progress linked to the player's CrazyGames account, and new players
  landing in gameplay immediately. Ads and revenue start here.
- **What decides it:** four numbers against other games in the same category: average playtime, day 1 retention,
  conversion to gameplay, and the thumbnail's click-through rate (added on 23 November 2026).
- **Limits:** a first download of 50 MB at most, 250 MB in all, 1,500 files at most. The game is far under all three.
- **Ads:** only through the SDK, and a rewarded ad button must give something. Both are true today.

| Task | Size | Notes |
| --- | --- | --- |
| Decide play stats (D7) | S | If on: ByteBrew keys, plus the privacy check in `ANALYTICS.md` (children, EU and UK players) |
| Check each requirement against the live docs | S | |
| Full test pass | M | Every game, place and mode in `play_test.js`; every system in `meta_test.js`; screenshots at both sizes |
| Submit to Basic Launch | S | |

## Order, and why

1. **Phase 0 and Phase 1** first. Decisions and foundations are cheap now and dear later.
2. **Story and world** next. Places, rivals and the ending come from it, and the map is where new things appear.
3. **Rework the five games** before new ones, so new sports copy the better pattern.
4. **Progression and economy** once the content is known, so prices fit what there is to buy.
5. **Expand.** New sports, places, items and modes, each through the same checklist.
6. **Look**, mostly last, with screens kept plain until the rest is settled. The thumbnail can come at any time.
7. **CrazyGames.**

## How each piece of work is done

- One piece at a time, on its own commit, on this branch.
- Done means: `node tools/play_test.js all` and `node tools/meta_test.js` pass, new screenshots at 1280x720 and
  390x844 are looked at, and the README describes it.
- A new game or system brings its own robot or checks with it.

## Risks

| Risk | What keeps it small |
| --- | --- |
| The scope keeps growing and the game never ships | D4's cap. New ideas go on a list for the version after |
| A changed save loses a player's progress | Save version 3, with the move tested in `meta_test.js` |
| Art takes longer than code: every drawing is Python | Reuse looks (places are today's yard in new paint); draw new sprites in batches |
| `src/game.js` keeps growing | Split it in Phase 1 |
| A test that passes or fails at random hides real failures | Fix the flaky check in Phase 1 |

## For the version after

Ideas outside D4's cap wait here: the other new sports, more places, boss modes, 2 players on one screen, leaderboards,
and anything new that comes up while building.

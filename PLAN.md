# Duck Dunk Diving: the plan

Rewritten 14 December 2026, around the vision for the final version. This is a plan only: nothing in it is built yet.

What we have is a **demo** that needs a lot of refining. The final version has a proper intro, a home screen, then a
short tutorial. It plays in quick five-minute sessions, yet lasts for hours. It has an idle side game whose rewards feed
the main game, a skill tree, clothes unlocked by ads that change how a game plays, easter eggs, a streamlined UI, and
mini games good enough that players end up saying "I wanna fight other players".

## The vision, piece by piece

| You said | What it means for the game |
| --- | --- |
| A proper intro, a home screen, then a better tutorial | A new player gets a short intro, a tutorial of under a minute, then the home screen. A returning player gets the home screen and plays in one tap |
| Loops made for a quick five minutes | A run lasts 30 to 90 seconds. A session (open, play a few runs, spend, leave) fits in about five minutes and always ends with a reason to come back |
| Playable for hours | Long goals under the short ones: a skill tree, the dojo to rebuild, gear to collect and find, places and story, mastery, and ranks |
| A side game with idling, whose rewards tie into the main game | **The dojo**: the run-down dojo of the story earns and trains while the player is away, and is rebuilt room by room. Its rewards feed the sports, and the sports speed it up |
| A skill tree | One tree with a branch per sport, plus branches for the dojo and for bread. Its skills change how the duck plays, not only numbers |
| Ad locks on clothes that change the game loop | **Wild gear**: each piece turns one sport's world into another and changes one rule. Watching rewarded ads unlocks it |
| Easter eggs: a space-suit piece that makes SWIM space, a hockey-style mask that makes you wrestle ducks towards you | The first two wild gear pieces. Some wild gear is found by doing odd things, not bought |
| A more streamlined UI | 1 tap from home to a run (3 today, 4 on a new day), 4 tabs, badges in place of pop-ups |
| An addictive enough game that makes you want to fight other players | Competing with real players comes last, built on the sport most like a fight: WRESTLE |
| The mini games are liked, but aren't good enough | They're reworked first, before anything is built on top of them |

## The demo today

| | |
| --- | --- |
| Games | DIVE, SWIM, BIKE, WRESTLE, and RACE (swim, bike and dive in one run). Each is an endless run for a high score, with one timing skill |
| World | 4 dojos, each with a race rival and a coach. A race win opens the next one |
| Progression | Levels per sport, 5 difficulties opened by level, 23 items: 10 help in one sport, 5 bring more bread, 8 are looks |
| Coming back | DAILY BREAD (7 steps) and 3 daily goals a day |
| Front door | Home, PLAY, then an 11-panel comic (SKIP is there), then the dive lesson |
| UI | Home to a run: PLAY, a sport, a difficulty (3 taps; 4 on a new day, when the DAILY panel opens over the home screen). The training screen has 5 sport cards and DOJOS, COACH, STATS, BACK. The shop has 5 tabs of 8 cards a page |
| Code | About 9,100 lines of plain JavaScript and Python, no build step. A sport is one file that joins with `D.addGame({...})` |
| Art | Drawn by Python scripts (`tools/art_kit.py`, `tools/more_art.py`) into PNG sheets. The whole build is under 1 MB |
| Tests | `tools/play_test.js` plays every sport with robots: all pass. `tools/meta_test.js`, 102 checks: 1 run in 5 had a failure (a flaky check) |
| CrazyGames | SDK v3, rewarded and midgame ads, cloud save. Not submitted. Play stats (ByteBrew) built but off |

## How a session goes

Three loops, one inside the other.

**A run: 30 to 90 seconds.** One sport, a clear goal, a result, and AGAIN.

**A session: about five minutes.**

1. Open the game: the dojo has earned bread and trained students while you were away. Collect it (x2 with an ad).
2. See what's new today: the daily goals, a featured wild gear to try, a rival to beat.
3. Play 3 to 5 runs.
4. Spend: a skill point, a dojo room, a piece of gear.
5. Leave with a reason to come back: the dojo is full again in a few hours, a wild gear is 2 of 3 ads from yours for
   good, tomorrow's DAILY BREAD.

**The long game: hours and weeks.** The skill tree filled in, the dojo rebuilt, every wild gear unlocked and found,
every place and chapter, LEGEND in every sport, a rank among the rivals, and later among real players.

Targets for the economy sheet to check (Phase 3): the first 5 minutes teach one sport and give a reward; the first hour
opens every sport and the first wild gear; about 10 hours fill the skill tree; the dojo and the collection take weeks of
visits.

## The pieces

### 1. Better mini games, first

Everything else (skills, wild gear, the dojo's rewards, competing) sits on the sports. If they aren't good enough,
nothing on top saves them, so they come first.

Why they may not be good enough yet (to test, not settled):

- **No goal inside a run.** An endless run for a high score has no middle. Rounds, targets or a set length give it one.
- **One decision.** Each sport asks only "when do I tap?". A second choice, such as risk against safety or a route,
  makes runs differ.
- **Minute three feels like minute one.** Bigger moments are needed as a run goes on: combos, multipliers, a fever mode.
- **Feel.** Sound, shake, pauses and sparkles on every hit.

How: for each sport, build 2 or 3 quick variants (about a day each), and watch 3 to 5 people play them without
explaining anything. Keep what makes them ask for one more go. Cut or merge a sport that doesn't get there: four great
sports beat six good ones. Which sports stay is decided after this (D5).

### 2. The skill tree

- One tree: a branch for each sport, one for the dojo, one for bread and ads.
- A level in a sport gives a skill point (the levels exist today).
- Skills change how the duck plays. For example: DIVE, a third flap or slow motion over the ring; SWIM, a dash;
  BIKE, an air brake; WRESTLE, a counter-throw.
- Small to start: about 5 skills a branch, about 35 in all. Taking points back is free.
- It replaces the coaches' +50% and most of the gear's number boosts, so three systems don't do one job.

### 3. The idle side game: the dojo

- The story already has it: the old dojo is run down. While the player is away, the dojo earns bread and its students
  train. The player rebuilds it room by room: the tower, the pool, the ring, the rooftop track, the bread oven.
- It feeds the main game: bread, a few skill points, parts for gear, new coaches as students graduate.
- The main game feeds it: the better the player's best runs, the faster the dojo earns ("the students learn from you").
  Daily goals give building materials.
- Away time is capped (8 hours to start), so coming back matters. Collecting can be doubled with an ad.
- A small active part, under 30 seconds a visit (tap a student to push them, choose the next room), so it is a side game
  and not only a menu.
- Idle must never be faster than playing: about a quarter of what an hour of runs brings (D7).

### 4. Wild gear and easter eggs

A new kind of item. Worn, it turns one sport's world into another and changes one rule. One for each sport to start:

| Wild gear | Sport | What changes |
| --- | --- | --- |
| SPACE SUIT | SWIM | The pool becomes space: low gravity, asteroids and satellites for junk, stars for bubbles |
| HOCKEY MASK | WRESTLE | Turned around: the duck pulls rivals towards him and throws them out behind him |
| BALLOON HAT | DIVE | The duck falls upwards, into a ring in the clouds |
| WITCH HAT | BIKE | A broom in place of the bike, over the roofs of a town at Halloween |

- **Unlocking with ads (D6).** Recommended: one rewarded ad to try a piece for 3 runs; 3 ads, on any days, to keep it.
  CrazyGames requires a rewarded ad to be the player's choice and to give what it promised.
- **Easter eggs.** Some wild gear isn't in the shop: it is found by doing odd things, such as diving into the poster 10
  times, swimming down the drain, or tapping the moon at the neon dojo. A board of rumours at the dojo gives hints.
- **Original looks only (D8).** An Among Us crewmate and Jason's mask belong to their owners, and CrazyGames' developer
  terms say the game may not contain material protected by someone else's copyright or trademark. A lookalike risks a
  rejection or a takedown. The jokes still work in the game's own look: a chunky space suit with a round visor (not the
  bean shape and backpack), and a plain goalie mask (without the red marks).

### 5. The front door: intro, tutorial, home screen

- **Intro.** Under 20 seconds, skippable, once. Recommended: make it playable. Three quick panels (the duck dumped for
  Robo-Duck, the fall into the sewer, the old duck's dojo), then the duck is on the tower and the first dive is the
  tutorial. This keeps the intro you want and still drops new players into play at once, as CrazyGames asks.
- **Tutorial.** Under a minute: one dive, one instruction at a time, learned by doing. The other sports teach
  themselves in their first 10 seconds, with one line from the coach.
- **Home screen.** One big PLAY that starts the last sport on the last difficulty. Swipe to change sport. The dojo can
  be seen from the home screen. Four tabs: PLAY, DOJO (the idle game and the skill tree), CLOSET (gear), and later
  COMPETE. Daily rewards as a badge, not a panel over everything.

### 6. A streamlined UI

| | Today | Planned |
| --- | --- | --- |
| Home to a run | 3 taps (4 on a new day) | 1 tap |
| Change sport | Back to training, pick a card | Swipe on the home screen |
| Daily rewards | A panel over the home screen | A badge |
| Menus | Home, training, dojos, coaches, stats, shop (5 tabs), settings | 4 tabs |
| Closing a panel | A BACK button | A tap outside it, or BACK |

The UI is designed once the skill tree, the dojo and wild gear exist, so screens aren't drawn twice. It starts as rough
wireframes, tried on a phone.

### 7. Competing with other players

The goal is that players want it. It is built last, once the solo game shows that players stay, because playing real
people needs a game server, matchmaking, protection against cheating, and CrazyGames' multiplayer setup (rooms through
the SDK, invite links, chat off unless filtered).

1. **Rivals (with the solo game).** A ladder of AI rival ducks, each with a name, a style and a rank, clearly AI. The
   weekly challenge, with leaderboards if CrazyGames offers them.
2. **Ghost duels.** Race or dive against a recording of a real player's run. A small server stores the runs.
3. **WRESTLE online, 1 against 1.** Short rounds, in real time. A game server is needed; which one is decided then.

Two things to prepare early, both for step 3:

- WRESTLE is one-sided today: the rival attacks and the duck counters. Two players need the same moves, so a fair
  two-sided version is designed in Phase 2, played first against the AI.
- Its code picks moves with `Math.random` and steps by frame time, so two copies of a fight drift apart. A fixed step
  and a shared random seed keep them in step.

Ranked fights switch off wild gear and the skill tree, or even them out (D9). CrazyGames lets multiplayer games skip
Basic Launch and go straight to Full Launch.

### 8. Story, places and new sports

Still wanted, now serving the pieces above: a story in chapters, a town map with new places (the beach, the sewer from
the intro, the rich kid's mansion, Robo-Duck's lab), new sports only once the current ones are good, and an item pack.

## Decide first

| # | Decision | Recommendation |
| --- | --- | --- |
| D1 | **What stays** | The duck and his story, the flat MS Paint look, one or two buttons per sport, plain HTML and JavaScript in the browser (a server for competing can sit beside it) |
| D2 | **The rule that the original stays untouched** | Drop it. Commit `a65c1a5` keeps the original for good |
| D3 | **Lengths** | A run of 30 to 90 seconds, a session of about 5 minutes, a tutorial under a minute, an intro under 20 seconds |
| D4 | **The intro** | Playable: three quick panels, then the first dive is the tutorial |
| D5 | **Which sports stay** | Decided after the playtests in Phase 2 |
| D6 | **How ads unlock wild gear** | One ad tries a piece for 3 runs; 3 ads keep it |
| D7 | **How strong idle is** | About a quarter of what an hour of runs brings, with 8 hours of away time at most |
| D8 | **Easter egg looks** | The game's own designs: nods, not copies of other games' or films' characters |
| D9 | **Skills and wild gear when competing** | Off in ranked fights, or evened out |
| D10 | **How players compete, and when** | AI rivals with the solo game; ghost duels, then WRESTLE online, once launch numbers show players stay |
| D11 | **A `main` branch** | Make `main` the default branch, from the current commit |
| D12 | **Play stats** | Decided later, by Phase 6 at the latest |

## The order

| Phase | What | Done when |
| --- | --- | --- |
| 0 | **Decide** D1 to D11 | The answers are written here |
| 1 | **Foundations** | The code is ready for new systems and the tests can be trusted |
| 2 | **Find the fun**: rework the sports | People who play them ask for one more go |
| 3 | **The loops**: skill tree, the dojo, rewards that tie them to the sports, the economy | A 5-minute session has a start, a middle and a reason to come back |
| 4 | **Wild gear and easter eggs** | 4 wild gear pieces, ad unlocks, 3 easter eggs |
| 5 | **The front door and the UI**: intro, tutorial, home, menus | 1 tap to play; a new player is playing within 20 seconds |
| 6 | **Content and launch**: story, places, AI rivals, then CrazyGames' Basic Launch | Submitted |
| 7 | **Compete**: ghost duels, then WRESTLE online | Real players fight each other |

### Phase 1: foundations

| Task | Size |
| --- | --- |
| Save version 3, with a move from version 2 (bread, items and progress carry over) | medium |
| Split `src/game.js` (973 lines): home, training, shop, stats, settings and panels into their own files | medium |
| Tables for the new systems: skills, dojo rooms, wild gear, places | small |
| Find and fix the flaky check in `meta_test.js` | small |
| A checklist for a sport: game file, art, tutorial line, goals, skills, wild gear, play stats, robot, race leg | small |
| A tuning panel (`?tune`) to change a sport's numbers while playing it, for the playtests | medium |

### Phase 2: find the fun

| Task | Size |
| --- | --- |
| 2 or 3 variants of each sport, each with a goal inside a run, a second choice, and bigger moments later on | large |
| Playtests: 3 to 5 people per round, watched, not helped. Notes on where they smile, stop or ask for more | medium |
| Keep, merge or cut each sport (D5) | small |
| A two-sided WRESTLE, played against the AI | medium |
| Feel: sound, shake and pauses on every hit, in every sport that stays | medium |

### Phase 3: the loops

| Task | Size |
| --- | --- |
| The economy sheet: bread, skill points and materials in and out, against the targets above | medium |
| The skill tree (about 35 skills) | large |
| The dojo: rooms, students, earning while away, a visit's active part | large |
| Rewards both ways between the dojo and the sports | medium |
| The coaches and today's gear boosts folded into the tree | small |

### Phase 4: wild gear and easter eggs

| Task | Size |
| --- | --- |
| Wild gear as a system: a world look and one rule change per sport | medium |
| SPACE SUIT, HOCKEY MASK, BALLOON HAT, WITCH HAT | large |
| Ad unlocks: try for 3 runs, keep after 3 | small |
| 3 easter eggs and the board of rumours | medium |

### Phase 5: the front door and the UI

| Task | Size |
| --- | --- |
| Wireframes of every screen, tried on a phone | small |
| The playable intro and the tutorial dive | medium |
| The home screen: PLAY, swipe between sports, the dojo in view, four tabs | large |
| The closet (gear) and the dojo screens | medium |
| Every screen at 390x844 and 1280x720 | medium |

### Phase 6: content and launch

| Task | Size |
| --- | --- |
| The story in chapters, and the town map | large |
| New places (2 or 3) and an item pack | medium |
| The AI rivals ladder and a weekly challenge | medium |
| Music: a tune per place | medium |
| Thumbnail and cover art (how often it is clicked is one of the four numbers CrazyGames judges a new game by) | small |
| Play stats decided (D12); CrazyGames' requirements checked on the live docs; full test pass | medium |
| Submit to Basic Launch | small |

### Phase 7: compete

| Task | Size |
| --- | --- |
| WRESTLE in a fixed step with a shared seed | medium |
| Ghost duels, with a small server for runs | large |
| WRESTLE online: a game server, matchmaking, CrazyGames rooms and invites | large |
| Ranks and seasons | medium |

## CrazyGames

From search summaries of CrazyGames' developer docs. The docs site was blocked from the session that wrote this, so
check each line on the live pages before submitting.

- **Basic Launch:** a limited audience for 7 to 21 days. No SDK needed.
- **Full Launch:** the SDK, a full QA review, progress linked to the player's CrazyGames account, new players dropped
  into play at once. Ads and revenue start here.
- **What decides it:** four numbers against other games in the same category: average playtime, day 1 retention,
  conversion to gameplay, and the thumbnail's click-through rate (added 23 November 2026).
- **Limits:** a first download of 50 MB at most, 250 MB in all, 1,500 files at most. The game is far under all three.
- **Ads:** only through the SDK; a rewarded ad must give something.
- **Multiplayer:** rooms passed through the SDK so CrazyGames' Join and Invite work; chat only with a filter and a way
  to turn it off. Multiplayer games may skip Basic Launch.

## How each piece of work is done

- One piece at a time, on its own commit, on this branch.
- Done means: `node tools/play_test.js all` and `node tools/meta_test.js` pass, new screenshots at 1280x720 and 390x844
  are looked at, and the README describes it.
- A new sport or system brings its own robot or checks.

## Risks

| Risk | What keeps it small |
| --- | --- |
| The scope keeps growing and the game never ships | The phases' "done when"; new ideas wait for the version after |
| Systems built on sports that aren't fun | Phase 2 before Phase 3 |
| Idle makes playing pointless | D7: idle stays well below what playing brings |
| Ads feel like a wall | Every wild gear can be tried by ad and kept by ads; nothing needed to progress is behind an ad |
| A lookalike gets the game rejected | D8: original designs only |
| Competing is built before players stay | It comes after launch, when the numbers show they do |
| A changed save loses a player's progress | Save version 3, with the move tested |
| A flaky test hides real failures | Fixed in Phase 1 |

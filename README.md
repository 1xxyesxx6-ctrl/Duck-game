# Duck Dunk Diving

One-tap arcade mini games in a flat MS Paint style. A duck, dumped by his rich kid for a robot duck, trains in an old
duck's run-down city dojo for the duck triathlon. Plain HTML5 canvas and JavaScript, no build step, made for
CrazyGames.

## Play it

Serve the folder and open `index.html`, for example:

```
python3 -m http.server 8000
```

then go to http://localhost:8000. Tap, click or press any key: every game uses one button, held or let go.

| Game | How it plays |
| --- | --- |
| DIVE | Hold to charge, leap off the rusty tower, flap twice at most, and dunk into the floating ring. Further on: hoops to fly through (+2), gulls that knock you back, a beach ball to bounce off for a trick shot, and a gold ring that counts double. |
| SWIM | Hold to dive, let go to float up, and dodge the junk in the old pool. Further on the pool comes in stretches, each in a new order every run: fish that swim at you, jellies that reach for you, anchors that drop as you come, and bubbles that push you up. Rings on the way score 2 more. |
| BIKE | Pedal over the rooftops, take the ramps at speed, flip, and land on your wheels. Further on: roofs with no ramp, boxes that slow you down, and pigeons in the way. |
| WRESTLE | When the masked rival rears up (!), hold to dig in. Let go while he is dizzy to shove him, and push him out of the ring. Each rival fights his own way: heavy slams, quick double charges, grabs (let go, or he throws you), fake charges and tricks. |
| RACE | Race day: swim, bike and dive in one run against Robo-Duck's clock. The first win plays the ending. |

Points level the duck up in each game (Robo-Duck is level 10 at everything). Bread buys hats, glasses, capes and duck
colours. Some things can only be won: the LAUREL for beating Robo-Duck, the red MASK for 25 ring-outs.

## Difficulty

Once a game's first lesson is learned, its card opens a difficulty picker. Harder difficulties open as the duck levels
up in that game, and they train him faster: each point a run scores gives more skill toward the next level.

| Difficulty | Opens at | Skill |
| --- | --- | --- |
| NORMAL | LV 1 | x1 |
| HARD | LV 2 | x2 |
| EXPERT | LV 4 | x3 |
| MASTER | LV 6 | x4 |
| LEGEND | LV 8 | x5 |

On a harder difficulty a run starts as if it were already further on: what comes later in a run comes sooner and
faster. In DIVE the ring is smaller too, and in SWIM, EXPERT and up are quicker still. In WRESTLE the rivals get
ready quicker, stay dizzy less, fake more and are heavier to shove. In RACE, Robo-Duck is faster (the race's swim,
bike and dive legs play the same on every difficulty).
The game remembers the difficulty last picked in each game, and AGAIN keeps it.

The game-over panel counts up the skill the run gave (+21 SKILL, EXPERT x3) and fills the game's level bar; the bar
flashes gold at a level up. A new difficulty opening is news on the panel, like a level up.

## Coming back each day

- **DAILY BREAD.** A gift the first time the game is opened each day. It grows over seven steps (20, 30, 40, 50, 60, 80
  and 120 bread), then starts again. A missed day never takes a step back. A tap on x2 doubles it with an ad.
- **Daily goals.** Three a day, such as DUNK 6 TIMES, 3 CLOSE CALLS or SCORE 7 IN SWIM. They come from the games that
  are open and are sized to the level there. Each pays 20 to 40 bread, and all three pay 50 more. New goals come at
  midnight. The DAILY button on the home screen counts them. The game-over panel shows the next goal for that game, or
  how close the run came to the best score.

## Gear that helps

Worn items now change how the duck plays. A shop card shows, in its corner, the game its item helps in.

| Item | What it does |
| --- | --- |
| PROPELLER | One more flap in DIVE |
| HEADBAND | A slower power bar in DIVE |
| CAPE | A bigger ring in DIVE |
| MEDAL | Easier perfect dunks in DIVE |
| SWIM CAP | A slimmer duck in SWIM |
| SNORKEL | Takes one bonk a run in SWIM |
| HELMET | Saves one bad landing a run in BIKE |
| ROCKET | Faster pedals in BIKE |
| MASK | Rivals stay dizzy longer in WRESTLE |
| LAUREL | A slower Robo-Duck in RACE |
| PARTY, SHADES, BOW TIE | 10% more bread from runs |
| PIRATE | 20% more bread from runs |
| CROWN | 30% more bread from runs |

Duck colours stay just for looks.

## Play stats

`src/track.js` records how people play: which games they pick, how long they play, where they stop, what they buy,
which ads they choose and how often they come back. Nothing is sent anywhere until ByteBrew's keys are added. Players
can turn it off in SETTINGS > PLAY STATS. [ANALYTICS.md](ANALYTICS.md) lists every event, how to turn it on, and the
questions it answers.

## The original and what was added

The first commit, `a65c1a5`, is the original game: a byte-for-byte copy of the "Duck Dunk Diving" artifact (26 files).
The original artifact itself was never edited. Everything after that commit continues the game along its plan: the
COMING SOON wrestling card, race day against Robo-Duck, gear that helps, daily goals and DAILY BREAD, play stats, and
more to every game further on. Race day keeps the lessons as they were: none of the new obstacles come in a race.

New files:

- `src/games/race.js`: race day. `src/ending.js`: the five-panel comic after the first win.
- `src/games/wrestle.js`: wrestling, lesson four.
- `src/perks.js`: what each item does. `src/daily.js`: DAILY BREAD and the daily goals. `src/track.js`: play stats,
  described in `ANALYTICS.md`.
- `assets/more0.png`, `assets/more.js`: the new drawings (Robo-Duck racing, the finish flag, the laurel, the ring, the
  masks, the hoop, gulls, beach ball and gold ring, fish, jellies, anchors and vents, boxes and pigeons, and the
  wrestling's "let go" sign), in a sheet of their own so the original sheets and `assets/manifest.js` stay
  byte-identical.
- `tools/`: the art kit and tests (below).

Changes to original files:

- `index.html`: script tags for the new files, and the page description.
- `src/items.js`: two rows, the LAUREL hat and the MASK.
- `src/game.js`:
  - The how-to title now shrinks to fit its panel, because "HOW TO WRESTLE" is wider than the panel at the fixed size
    the original used for four-letter names.
  - Events the new files listen to (`D.on`), and the parts of the game they build on (`D.shell`).
  - The gear's bread bonus, and the shop saying what gear does.
  - A line on the game-over panel: the next game to open, today's goal, or how close the best score was.
  - The PLAY STATS switch in SETTINGS, and two rows in STATS: days played and daily goals. The STATS counters go in
    two columns when there are more than 16 of them.
  - A key press on the home screen goes to an open panel instead of starting a run under it.
  - The difficulty picker, the skill each difficulty gives, and the skill count and level bar on the game-over panel.
    The game-over panel is taller for them.
  - Each run's difficulty for the games: `D.kit.tier()` gives 0 (NORMAL) to 4 (LEGEND), and always 0 in a race's legs.
- `src/games/dive.js`, `src/games/swim.js`, `src/games/bike.js`: where the gear changes the game, what comes
  further on in each (see the table above), how far on a harder difficulty starts, and what ended each run for the
  play stats. The first dives, swims and roofs play as before on NORMAL.
- `src/games/race.js` marks race day, so the lessons leave their new obstacles out of it, and makes Robo-Duck faster
  on a harder difficulty.

## Tools

- `python3 tools/more_art.py` draws the new art into `assets/more0.png` and `assets/more.js`. It needs Pillow and
  numpy.
- `tools/art_kit.py` is the drawing kit the original art was made with, recovered from the original project.
  `python3 tools/check_art.py` draws the original sheets again in a temporary folder and checks that they match the
  ones in `assets/`.
- `node tools/play_test.js [race|wrestle|bike|swim|dive|lessons|all] [--runs N] [--size WxH] [--shots DIR] [--tier T]`
  plays the games in a headless browser with robot players, in real time with uneven frame times, and fails on any
  error in the page. Wrestling is also lost on purpose, continued through the ad, and lost again (`--quit N`: after N
  ring-outs; `--react MIN,MAX`: how slowly the robot reacts, in seconds). The lessons are played for up to `--secs S`
  each. Runs alternate between 1280x720 and a 390x844 phone. `--shots` saves screenshots, including the first time
  each new obstacle comes. `--tier T` plays on a difficulty, 0 (NORMAL) to 4 (LEGEND), with the level it needs. Each
  run's line says what ended it. It needs Playwright.
- `node tools/meta_test.js [--sdk PATH]` checks the daily goals and DAILY BREAD, with the clock moved on by days. It
  checks each item's effect in its game, the difficulty picker and the skill each difficulty gives, and every play
  stats event, including what ended each run and that PLAY STATS off sends nothing. With
  `--sdk` (ByteBrew's `dist/ByteBrewSDK.js` from the npm package `bytebrew-web-sdk@1.0.1`), it also runs ByteBrew's real
  script against a stand-in for its server. It needs Playwright.

## Ads

The CrazyGames SDK v3 is loaded by `index.html`. Rewarded ads only play when the player taps CONTINUE, x2 BREAD,
+30 BREAD, or x2 on DAILY BREAD. Midgame ads only play between runs. Without the SDK (for example when testing locally), the game shows short
demo ads instead.

## Still planned

- An item pack: new things to win and buy.
- Levels that change how the duck plays (worn gear does now, and each level opens harder difficulties).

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
| DIVE | Hold to charge, leap off the rusty tower, flap twice at most, and dunk into the floating ring. |
| SWIM | Hold to dive, let go to float up, and dodge the junk in the old pool. |
| BIKE | Pedal over the rooftops, take the ramps at speed, flip, and land on your wheels. |
| WRESTLE | When the masked rival rears up (!), hold to dig in. Let go while he is dizzy to shove him, and push him out of the ring. |
| RACE | Race day: swim, bike and dive in one run against Robo-Duck's clock. The first win plays the ending. |

Points level the duck up in each game (Robo-Duck is level 10 at everything). Bread buys hats, glasses, capes and duck
colours. Some things can only be won: the LAUREL for beating Robo-Duck, the red MASK for 25 ring-outs.

## The original and what was added

The first commit, `a65c1a5`, is the original game: a byte-for-byte copy of the "Duck Dunk Diving" artifact (26 files).
The original artifact itself was never edited. Everything after that commit continues the game along its plan: the
COMING SOON wrestling card, and race day against Robo-Duck.

New files:

- `src/games/race.js`: race day. `src/ending.js`: the five-panel comic after the first win.
- `src/games/wrestle.js`: wrestling, lesson four.
- `assets/more0.png`, `assets/more.js`: the new drawings (Robo-Duck racing, the finish flag, the laurel, the ring, the
  masks), in a sheet of their own so the original sheets and `assets/manifest.js` stay byte-identical.
- `tools/`: the art kit and tests (below).

Changes to original files, all small:

- `index.html`: four script tags for the new files, and the page description.
- `src/items.js`: two rows, the LAUREL hat and the MASK.
- `src/game.js`: one line. The how-to title now shrinks to fit its panel, because "HOW TO WRESTLE" is wider than the
  panel at the fixed size the original used for four-letter names.

## Tools

- `python3 tools/more_art.py` draws the new art into `assets/more0.png` and `assets/more.js`. It needs Pillow and
  numpy.
- `tools/art_kit.py` is the drawing kit the original art was made with, recovered from the original project.
  `python3 tools/check_art.py` draws the original sheets again in a temporary folder and checks that they match the
  ones in `assets/`.
- `node tools/play_test.js [race|wrestle|all] [--runs N] [--size WxH] [--shots DIR]` plays the race and the wrestling in
  a headless browser with robot players, in real time with uneven frame times, and fails on any error in the page.
  Wrestling is also lost on purpose, continued through the ad, and lost again. Runs alternate between 1280x720 and a
  390x844 phone. `--shots` saves screenshots. It needs Playwright.

## Ads

The CrazyGames SDK v3 is loaded by `index.html`. Rewarded ads only play when the player taps CONTINUE, x2 BREAD or
+30 BREAD. Midgame ads only play between runs. Without the SDK (for example when testing locally), the game shows short
demo ads instead.

## Still planned

- An item pack.
- Levels and gear that change how the duck plays.
- A daily goal with a bread reward.

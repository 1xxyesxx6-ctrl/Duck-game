# Play stats

The game records how people play: which games they pick, how long they play, how far they get, where they stop, what
they buy and wear, which ads they choose, and how often they come back. `src/track.js` records it. It goes to
[ByteBrew](https://bytebrew.io), free game analytics and a CrazyGames partner.

## In short

- **Nothing is sent until you add ByteBrew's keys.** Until then the events stay in the page, and you can watch them
  (below).
- **Anonymous.** The game makes a random id, 16 hex digits, the first time it runs. It records no names, accounts or
  email addresses. ByteBrew's own script adds a random id of its own (in a cookie), the screen size, the browser's
  language and country, and the browser itself.
- **Players can turn it off** in SETTINGS > PLAY STATS. When they do, nothing more is recorded or sent, and ByteBrew is
  told to stop as well.
- **Never inside claude.ai.** ByteBrew is not loaded in a claude.ai preview of the game.

## Turn it on

1. Make a free account on ByteBrew and add the game to it as a web game.
2. Find the game's app ID and SDK key on its page there.
3. Put them in `src/track.js`, in the line `const KEYS = Object.assign({ app: '', key: '' }, ...)`:
   `{ app: 'YOUR APP ID', key: 'YOUR SDK KEY' }`. (Or set `window.DDD_STATS_KEYS = { app: ..., key: ... }` in a script
   that runs before the game's scripts.)
4. Upload the new build to CrazyGames.

The game then loads ByteBrew's web script, version 1.0.1, from jsDelivr. A hash check means the browser refuses the
file if it ever changes. ByteBrew records its own events too (a new player, a visit, its end), and its dashboard builds
players, sessions and retention from them. The game's events below appear in ByteBrew as custom events, each with its
values as `key=value;key=value`.

**Retention on CrazyGames.** The game runs in a frame on CrazyGames' site. Browsers that block or limit cookies in such
frames (Safari, Firefox, and Chrome in some settings) can make ByteBrew's cookie id short-lived, so ByteBrew may count
one player as several. The game's own fields in `session_start` (`new`, `day`, `days`, `session`, `away`) come from the
game's save instead (a CrazyGames cloud save, or the browser's storage). Use them for retention when the two disagree.

## Watch it without ByteBrew

Add `?stats=log` to the game's address, for example `http://localhost:8000/?stats=log`. The browser console then shows
each event as it happens: `[play stats] run_end {"game":"dive","how":"over",...}`. In the console, `DDD.track.log` holds
the last 200 events.

## The events

Text values are single words: letters, digits, `_`, `+` and `-`. Yes and no are 1 and 0.

| Event | When | Values |
| --- | --- | --- |
| `session_start` | Each visit, once the game has loaded | `new` (first visit on this save), `day` (days since the first visit), `days` (days played), `session` (visits so far), `away` (days since the last visit), `dev` (`desktop`, `phone`, `tablet`), `tall` (a portrait screen), `plat` (`crazygames`, `claude`, `local`, `web`), `lv` (level over all games), `bread`, `sound`, `music`, `load_s` (seconds to load) |
| `new_day` | The first visit of a calendar day | `days` |
| `screen` | A screen or panel opens | `name`: `home`, `shop`, `stats`, `train`, `settings`, `howto`, `daily` |
| `story` | The intro comic starts | `first` (1: before the first run, 0: watched again from SETTINGS) |
| `lesson_done` | A game's first lesson is learned | `game`, `secs` (seconds played this visit) |
| `run_start` | A run starts | `game`, `again` (the same game as the last run), `lv` (level in this game), `gear` (what the duck wears that helps, as `propeller+cape`), `day`, `t` (seconds into the visit) |
| `run_end` | A run ends, or the player quits it | `game`, `how` (`over`, `quit`), `score`, `best`, `new_best`, `secs` (run length), `bread` (found, with the gear bonus), `cont` (continued after an ad), `lv`, `fps` (frames per second: slow devices), `mouse` (played with a mouse) |
| `level_up` | A run levels the duck up in a game | `game`, `lv` |
| `unlock` | A game opens | `game`, `day` |
| `race_win` | Robo-Duck is beaten | `first`, `secs` |
| `earn` | An item is won by playing | `item` |
| `shop` | An item is bought, worn, or refused | `item`, `act` (`buy`, `wear`, `cant`), `why` (`bread`: too dear, `need`: not won yet), `price`, `bread` (left) |
| `perk_save` | The SNORKEL or the HELMET saves a run | `item` |
| `goal_done` | A daily goal is done | `goal`, `n`, `bread`, `game` (`any` for any game) |
| `goals_all` | All three daily goals are done | `bread` |
| `daily_bread` | DAILY BREAD is taken | `step` (1 to 7), `bread`, `twice` (doubled by an ad) |
| `ad` | An ad ends | `kind` (`continue`, `double`, `bread`, `gift`, `break`), `ok` (it played to the end) |
| `setting` | A setting changes | `key` (`sfx`, `music`, `vib`, `share`), `on` |
| `session_end` | The page is hidden or closed (a phone locked, another tab) | `secs` (seconds played this visit), `runs`, `last` (the screen it was on), `total` (seconds played on this save) |
| `session_back` | The page is shown again | `day` |
| `error` | An error in the game's code (5 a visit at most) | `msg`, `at` (file and line), `screen` |

## Questions it answers

| Question | Look at |
| --- | --- |
| Do players come back the next day, and a week later? | ByteBrew's retention. Or: of the players with `session_start` `new` 1, how many send `session_start` with `day` 1, and with `day` 7. |
| How long do they play? | `session_end` `secs`, and `total` |
| Which games do they like? | `run_start` by `game`; how often `again` is 1 (one more go); `run_end` `secs` by `game` |
| Where do they get stuck? | `run_end` `score` and `best` by `game` and `lv`; `unlock` `day` (days until each game opens); `lesson_done` `secs` |
| Where do they leave? | `session_end` `last`, and `runs` |
| Do the daily rewards bring them back? | `daily_bread` by `step`; `goal_done` by `goal`; how many reach `goals_all` |
| What do they want to buy? | `shop` `buy` by `item`; `cant` with `why` `bread` is an item wanted but too dear |
| Does the gear help? | `perk_save`; `run_end` `score` by `gear` (from `run_start`) |
| Which ads do they choose? | `ad` by `kind`, and `ok` |
| Does it run well everywhere? | `run_end` `fps` by `dev`; `error` `msg` and `at`; `session_start` `load_s` |

CrazyGames' developer portal shows its own numbers for the game. These events add what happens inside it.

## Privacy

- The events hold nothing that names anyone.
- CrazyGames' players include children, and players in the EU and the UK. Before you add the keys, check CrazyGames'
  developer rules on outside scripts and analytics, ByteBrew's terms, and whether the law where your players live
  requires asking them first. This guide is not legal advice.
- If the game gets a privacy note of its own, it should name ByteBrew, say what is sent (the events above, plus
  ByteBrew's random id cookie, screen size, language, country and browser), and point to SETTINGS > PLAY STATS.

## Checked by

`node tools/meta_test.js --sdk PATH` (see the README). PATH is the `dist/ByteBrewSDK.js` file of the npm package
`bytebrew-web-sdk@1.0.1`. The test runs ByteBrew's real script against a stand-in for its server and checks:

- what the game sends, and in what format;
- that no event from before ByteBrew's first answer is lost;
- that PLAY STATS off stops it, and on starts it again.

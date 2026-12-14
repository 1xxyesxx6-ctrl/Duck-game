# Duck Dunk Diving: game design for the remake

Planned 14 December 2026. Nothing here is built yet. Numbers are starting points: the bots and the playtests tune them
(see `ARCHITECTURE.md`, "Testing"). Where this document and the code disagree, fix one of them in the same commit.

## 1. The game in one paragraph

A duck, dumped by his rich kid for a shiny Robo-Duck, falls into the city's sewers and is taken in by an old duck who
runs a falling-down dojo. He trains to win the duck triathlon. Each sport is played in runs of 30 to 90 seconds; a
career of events leads him across five places to a final race against Robo-Duck. Between runs he rebuilds the dojo
(an idle game that earns while the player is away), learns skills from a tree, collects clothes, and finds or unlocks
**wild gear**, clothes that turn a sport into something else. Later, players wrestle each other online.

## 2. Pillars

Every feature is checked against these. They are proposed; the owner confirms them (`PLAN.md`, decisions).

1. **One thumb, one minute.** Every sport plays with one or two buttons. A run lasts 30 to 90 seconds.
2. **Easy to start, deep to master.** Each sport has a risk dial (more danger, more points) and a skill ceiling that
   LEGEND-level players still push against.
3. **Something always next.** Every run ends with a result and a next step; every session ends with a reason to come
   back.
4. **Funny and warm.** The flat MS Paint look, slapstick, judges holding up cards, a duck with a story.
5. **Fair.** Power comes from skill and the skill tree. Ads give time, trials and doubles, never wins.
6. **Quick hits.** A reward within 10 seconds of opening, something earned every run, something new every minute or
   two. Big sounds, flashes and numbers for every win.

## 3. Why the demo's sports fall short, and the fix

The owner's verdict on the demo: the sports are **too simple**, **runs all feel the same**, and there's **no reason to
keep going**. Every sport in the remake answers all three:

| Problem | Fix, in every sport |
| --- | --- |
| Too simple | A **risk dial**: a choice made again and again between safe and greedy. A **combo**: clean play builds a multiplier (x1 to x5), a mistake drops it. A **trick layer** on top of the basic action |
| Runs feel the same | **Events**: short runs with a goal, a length and **modifiers** (wind, night, moving targets, rivals). **Beats** inside a run that escalate to a **finale moment**. Endless mode ramps by stages, each with a new look and hazard |
| No reason to keep going | **Stars** (1 to 3 per event) that open places and story. Sport **levels** that give skill points. The **dojo**, the **skill tree**, **wild gear**, **missions**, the **collection book**. A result screen that always shows the next thing |

## 4. Structure

### 4.1 The first minutes

**A new player:** boot (under 5 s) → playable intro (under 20 s) → tutorial dives (under 60 s) → first reward → home.
**A returning player:** boot → home (the dojo's earnings wait to be collected) → one tap on PLAY.

### 4.2 Home and its tabs

The home screen is the dojo itself, drawn as a scene, with students training at its stations. Over it:

| Tab | What's there |
| --- | --- |
| PLAY | The career map. The big button plays the next event. Endless runs and the weekly challenge sit here too |
| DOJO | The idle game: stations, students, upgrades, collecting |
| SKILLS | The skill tree |
| CLOSET | Clothes, wild gear, the collection book |
| VERSUS | Added in milestone M11 |

Corner: bread, stars, settings. Daily rewards and news are **badges** on tabs, never panels that open on their own.
Taps from home to a run: **one**.

### 4.3 Modes

| Mode | What it is | Opens |
| --- | --- | --- |
| Career | Five places, each with 8 events and a finale race. Stars open the way | From the start |
| Endless | One sport until you fail, by stages, for a high score | After that sport's first career event |
| Weekly challenge | One seeded endless run, the same for everyone that week, often with a wild gear piece | After place 1 |
| Daily missions | Three small goals a day | After the tutorial |
| Versus | WRESTLE against real players | Milestone M11 |

## 5. The loops

**A run, 30 to 90 seconds.** A goal shown at the start, beats that build up, a finale moment, a result with stars,
bread and XP, and two buttons: AGAIN and NEXT.

**A session, about five minutes.**

1. Open: collect what the dojo earned (x2 with an ad). Optional 20-second morning drill for a bonus.
2. See what's new: missions, a featured wild gear trial, the next event's stars.
3. Play 3 to 5 runs.
4. Spend: a skill point, a dojo upgrade, clothes.
5. Leave with a reason to return: the dojo full again in a few hours, a wild gear 2 ads from being yours, tomorrow's
   bread, a star short on an event.

**The long game, hours and weeks.** All five places and 135 stars, every sport to level 20, the full skill tree, the
dojo rebuilt, every wild gear unlocked or found, the collection book filled, endless records, and later a rank in
VERSUS.

**Targets** (the economy sheet checks them, section 11):

| By | The player has |
| --- | --- |
| 1 minute | Dived, scored, seen the judges |
| 5 minutes | Finished the tutorial, played 2 events, collected the first reward |
| 1 hour | Finished place 1, opened every sport, tried a wild gear piece |
| 3 hours | Places 2 and 3 |
| 10 hours | Place 5 and the ending |
| 15 hours | The skill tree full |
| 3 weeks of daily visits | The dojo fully rebuilt |

## 6. The sports

### 6.1 Common to all sports

- **Inputs.** ONE-button sports: tap or hold anywhere, SPACE or ENTER. TWO-button sports: left half and right half of
  the screen, or two keys each (A/D or LEFT/RIGHT). The sides can be swapped in settings.
- **Run kinds.** *Event*: a set length or count with 3 star targets. *Endless*: until failure, in stages. *Race leg*:
  a distance, inside RACE.
- **Combo.** Clean actions add to a combo meter; every 5 clean actions raise the multiplier (x1 up to x5). A mistake
  drops it to x1. The multiplier shows big on screen.
- **Stages in endless.** Every 45 to 60 seconds of play a new stage: a change of light (dawn, noon, sunset, night), a
  new hazard, faster pace. A banner names it.
- **Feel kit**, shared: hit-stop (60 to 100 ms) on impacts, screen shake by strength, squash and stretch, particles,
  a sound for every action, slow motion for a perfect, number pops. All of it lighter with reduced motion.
- **Bots.** Every sport has a bot that plays its rules with a skill level from 0 to 1 (timing error, reaction delay,
  how greedy it is). Bots tune the star targets and test the rules. RACE rivals and WRESTLE opponents are bots.

### 6.2 DIVE: trick diving (one button)

**Actions.** On the board, hold to charge: a power bar swings up and down. Let go to jump. In the air, **hold to tuck**
(the duck spins; each full turn is a rotation) and **let go to open up** (spinning stops). A **quick tap** in the air
(under 0.18 s) is a flap that nudges the distance, twice at most.

**The entry.** What scores is how he enters the ring floating in the pool:

| Entry | Body angle at the water | Points |
| --- | --- | --- |
| RIP | Within 15° of straight down | x2, a tiny splash, slow motion |
| CLEAN | Within 35° | x1 |
| SPLAT | Worse (a belly flop) | x0.3, a huge splash, the crowd winces |
| MISS | Outside the ring | 0, combo lost |

A dive scores `ring (10; gold ring 20) × (1 + 0.5 × rotations) × entry`, times the combo.

**Risk dial.** Before each dive the player picks a board: **3 m, 5 m or 10 m**. Higher means more air time for
rotations and more points, but a faster power bar and a farther ring. And every extra rotation risks a SPLAT.

**An event.** 5 dives. After each, three duck judges hold up cards from 0 to 10 (the cards follow the entry and the
rotations). The last dive is the **showstopper**: worth x1.5, with a drum roll.

**Modifiers.** Wind (an arrow and a sock on the tower), a ring that drifts, hoops in the air (+5 each), gulls that knock
him off his line, a beach ball to bounce off for a trick shot, night (only the moon lights the ring), a small ring, a
gold ring.

**Endless.** Dive until 3 misses. Each stage the ring is smaller and moves more, and new hazards join.

**Skill tree.** A steadier power bar, a third flap, a faster tuck, a wider RIP window, a first SPLAT that counts as
CLEAN.

**Bot.** Picks a board by its greed, times the release with a skill-based error, plans its rotations, flaps to correct.

### 6.3 SWIM: breath and speed (one button)

**Actions.** Hold to dive down, let go to float up, as in the demo. New:

- **Breath.** Under water a breath meter drains; at the surface it refills. Empty: he bobs up, slow, and the combo is
  lost.
- **Dolphin kick.** Letting go at the bottom of a dive, in a small window as he turns, gives a burst of speed. Kicks in
  rhythm build speed and combo.
- **Speed is score.** Distance counts. A bonk on junk drops speed and the combo; in endless the third bonk ends the run.

**Risk dial.** Deep water has the bread, the rings and the fastest current, but more junk and less breath. The surface
is safe and slow (surface drag).

**Beats.** Junk walls with gaps, currents that push up or down, schools of fish, jellies that reach, falling anchors,
drains that suck, and a finale chase: **the pool vacuum**, an old cleaning robot that chases him and must be outswum.

**Events.** Lengths (100 m under a time), rings (collect N), the chase (survive 60 s), and lane races against a rival in
the next lane.

**Endless.** Distance, by stages.

**Skill tree.** Bigger lungs, a wider kick window, a slipstream (a little speed after a near miss), a free bonk.

**Bot.** Plans a line through the next junk, kicks with a skill-based timing error, surfaces when breath is low.

### 6.4 BIKE: rooftop tricks (two buttons: GO and TRICK)

**Actions.** Hold GO to pedal. TRICK: on a roof, a tap is a hop; in the air, a tap starts a flip and a hold is a
"superman" pose (style points, but he must let go before landing). Landing on both wheels, level enough, is CLEAN; else
he crashes (speed and combo lost; in endless the third crash ends the run).

**Combo.** Clean landings and tricks in a row, without stopping, build the multiplier. Letting go of GO keeps the combo
but slows him.

**Risk dial.** Routes split: the **high line** (tall roofs, ramps, big air, more points) or the **low line** (alleys and
low roofs, safe, fewer points). And how many flips to try before the ground comes.

**Beats.** Ramps, gaps with no ramp, boxes, rolling tires, pigeons (scatter them for points), washing lines to hop,
cranes, and a finale **big jump** across a street.

**Events.** Trick contest (score in 60 s), time trial (reach the end), rival race, and the big-jump challenge.

**Endless.** Distance plus tricks, by stages.

**Skill tree.** An air brake (hold GO in the air to slow a flip), faster flips, a helmet that saves one crash, a rocket
start.

**Bot.** Chooses routes by greed, times hops and flips with skill-based error.

### 6.5 WRESTLE: shove (two buttons: PUSH and BRACE), the same rules for both ducks

The demo's wrestling is one-sided: the rival attacks and the duck counters. In the remake both ducks have the same
moves, so the same rules work against bots now and against people in VERSUS later.

| Move | Input | Beats | Loses to |
| --- | --- | --- | --- |
| Jab | Tap PUSH | Grab (interrupts it) | Charge (a charge rolls through a jab) |
| Charge | Hold PUSH (wind-up shown with !), let go | Jab | Brace (the charger bounces off, dizzy) |
| Brace | Hold BRACE | Charge | Grab |
| Grab | Tap PUSH twice quickly, close to a bracing duck | Brace (he's thrown) | Jab |

- **The ring** is a line between the ropes. Each hit moves the fight along it; a duck pushed past the rope is out.
- **Stamina.** Bracing and charging cost stamina; it refills while standing. Empty: slow and easy to make dizzy.
- **A match** is best of 3 rounds, a round 15 to 25 seconds.
- **Teaching.** The first wrestling event uses only PUSH; the next adds BRACE; the third adds GRAB.

**Rivals.** Bots with styles: how often each move, how fast they react, and how honest their tells are (early rivals
always show their wind-up; later ones fake it). The demo's styles carry over: heavy, fast, grabber, bully, sneaky, champ.

**Events.** Single matches, a 3-match tournament, boss matches (Robo-Duck has a rocket charge), and modifier rings (ice,
a small ring, ropes that bounce).

**Endless.** A gauntlet of rivals; each one beaten raises the next one's level.

**Skill tree.** A counter-throw (a perfect brace throws him back), more stamina, a faster charge, longer dizziness.
**In VERSUS ranked fights the tree and wild gear are off.**

### 6.6 RACE: the triathlon (all sports)

Each place ends with a race: a **swim leg**, a **bike leg** and a **dive finish**, against three rival ducks shown on
screen. Rivals are bots running the same rules. The legs are distance versions of the sports.

- **Transitions.** Between legs, a quick tap-timing moment (pulling the cap off, clipping the helmet): good timing saves
  seconds.
- **Stars.** 1st place: 3 stars. 2nd: 2. 3rd: 1.
- **The finale dive** decides close races: its entry gives a time bonus (RIP -2 s, CLEAN -1 s).
- Later: race against ghosts of real players (VERSUS, M11).

### 6.7 New sports

None before launch. Candidates afterwards: SKATE, ROW, SKYDIVE, SURF, CANNONBALL. Each goes through the sport checklist
(`BUILD-PLAN.md`).

## 7. The career

### 7.1 Places

| # | Place | Rival | Coach (joins here) | Story beat |
| --- | --- | --- | --- | --- |
| 1 | OLD DOJO | Robo-Duck | Old Duck | The tutorial place. He beats Robo-Duck, but the kid doesn't care |
| 2 | HARBOR | Pink Panic | Captain | The rich kid comes to watch, with Robo-Duck upgraded |
| 3 | NEON | Night Duck | El Grande | A night circuit; Night Duck tries to cheat |
| 4 | GOLDEN | Golden Beak | Ace | The rich world: the kid's mansion side of town |
| 5 | ROBO LAB | Robo-Duck MAX | All of them | The final triathlon. The duck wins, and chooses the dojo |

Places 1 to 4 reuse the demo's looks (old, harbor, neon, gold). The ROBO LAB is new art.

### 7.2 Events

- **8 events per place**, two per sport (WRESTLE from place 1's event 6), then the **finale race**.
- 40 events and 5 races: **135 stars** in all.
- An event card shows: the sport, its goal, its modifiers, and its three star targets.
- The finale race needs **12 of the place's 24 event stars**. A finale win opens the next place and a story scene.
- Sports open in place 1 in this order: DIVE (the tutorial), SWIM (event 2), BIKE (event 4), WRESTLE (event 6), RACE
  (the finale).
- Every event is a data row: id, place, sport, kind, length, modifiers, seed, star targets, rewards. The bots check
  that the 3-star target is reachable and the 1-star target is kind.
- After the ending: **PRO** versions of every event (harder modifiers, a crown in place of a 4th star). Later, after
  launch.

## 8. Progression

| What | How it's earned | What it's for |
| --- | --- | --- |
| **Bread** | Events (by stars), endless (by score), the dojo, daily bread, missions, ad doubles | Dojo upgrades, clothes, wild gear (or ads) |
| **Stars** | Career events | Opening finales and places |
| **Sport XP and levels** | Playing a sport (and a little from its dojo station). Levels 1 to 20 per sport | Each level gives 1 skill point |
| **Skill points** | Sport levels (DIVE, SWIM, BIKE, WRESTLE: 20 each), dojo milestones | The skill tree |
| **Clothes** | The shop, missions, the collection book, easter eggs | Looks only |
| **Wild gear** | 3 rewarded ads, or 1,500 bread, or an easter egg | Endless and wild challenges |

**Clothes are looks only** in the remake. In the demo, worn items gave perks; now the skill tree does that job, and
gameplay-changing clothes are wild gear. This keeps balance and VERSUS fair.

**The demo's difficulty picker goes.** Career events and endless stages replace NORMAL to LEGEND.

### 8.1 The skill tree

- Five branches: DIVE, SWIM, BIKE, WRESTLE, DOJO.
- Each branch: 3 stat skills of 3 ranks (1 point a rank), 2 move skills (2 points each), 1 keystone (3 points):
  **16 points a branch, 80 in all**. That's every sport at level 20, about 15 hours in.
- A move or keystone changes how the duck plays (the third flap, the counter-throw); stat skills change numbers.
- Taking points back is free.
- The coaches' +50% from the demo becomes the DOJO branch's "coach" skills.

## 9. The dojo: the idle side game

**The idea.** The old dojo of the story is falling down. While the player is away, it earns bread and its students
train. The player rebuilds it, room by room. The home screen shows it.

**Stations.** TOWER (DIVE), POOL (SWIM), ROOF TRACK (BIKE), RING (WRESTLE), BREAD OVEN, DORM (beds and away time).
Each has levels 1 to 10.

**Students.** One joins with each place finished, more with dorm beds. Each is put at a station. A station's output is
`level × students × rate`. The oven makes bread; sport stations make a little bread and that sport's XP.

**Away time.** Earnings stop after 8 hours (the dorm raises it to 12). Collecting can be doubled by an ad.

**Ties to the main game.**

- *Dojo to game:* bread, sport XP, a few skill points at dojo milestones, sometimes a rumour (a hint to an easter egg).
- *Game to dojo:* each career star in a sport raises its station's output by 2% (students learn from the duck).
  Upgrades past level 5 need stars.

**A visit's active part.** A **morning drill**, optional, about 20 seconds: the students line up and the player taps in
rhythm. A good drill adds 10 to 50% to what's collected.

**The rule.** Idle never beats playing. The dojo earns about **a tenth** of what playing earns in the same time, so a
full night away is worth about 45 minutes of play.

**Costs.** An upgrade costs `200 × 1.6^(level - 1)` bread to start with.

## 10. Wild gear and easter eggs

**Wild gear** is clothing that, worn, turns one sport's world into another and changes one rule. It's worn in endless
runs and in wild challenges (the weekly challenge is often one), not in career events, so career stars stay fair.

| Piece | Sport | The world | The rule | Unlocked by |
| --- | --- | --- | --- | --- |
| BALLOON HAT | DIVE | Clouds and sky | He falls upwards, into a ring in the clouds | Ads or bread |
| PIRATE HAT | SWIM | The open sea | Waves lift and drop him; a shark chase; treasure for bread | Ads or bread |
| WITCH HAT | BIKE | A town at Halloween | A broom in place of the bike; TRICK loops the loop | Ads or bread |
| VIKING HELMET | WRESTLE | A longboat deck | The deck rocks and helps whoever is downhill | Ads or bread |
| SPACE SUIT | SWIM | Space | Oxygen in place of breath, low gravity, asteroids and satellites for junk | Easter egg |
| HOCKEY MASK | WRESTLE | An ice rink | PUSH pulls: rivals are pulled in and thrown out behind him | Easter egg |

- **Ads:** one rewarded ad lets the player try a piece for 3 runs; 3 ads in all (on any days) keep it. Or 1,500 bread.
- **Each piece needs:** a world look (backgrounds, hazards), a rule (a modifier in the sport's rules), and a short tune.

**Easter eggs** are found by doing odd things. A **rumour board** at the dojo gives vague hints, one more each time a
rumour is earned. To start with:

| Find | How |
| --- | --- |
| SPACE SUIT | In endless SWIM, swim into the deep-end drain 3 times in one run: it opens into space |
| HOCKEY MASK | At the NEON place, tap the dumpster behind the ring 13 times |
| GOLDEN DUCK colours | A RIP dive straight through the DUCK TRI poster's reflection in the pool |
| Robo-Duck's antenna (a hat) | Beat Robo-Duck MAX without bracing once |
| The kid's lost teddy (a back item) | Tap the mansion's window in place 4's story scene |
| Moon duck colours | At night, tap the moon 10 times between runs |

**Original looks only.** An Among Us crewmate and Jason's mask belong to their owners; CrazyGames' developer terms say
a game may not contain material protected by someone else's copyright or trademark. The SPACE SUIT is a chunky suit with
a round visor (not the bean shape and backpack). The HOCKEY MASK is a plain goalie mask (no red marks). Nods are fine;
copies are not.

## 11. The economy, to start with

To be checked and tuned in an economy sheet (`BUILD-PLAN.md`, M7) and by the bots.

| | Place 1 | Place 2 | Place 3 | Place 4 | Place 5 |
| --- | --- | --- | --- | --- | --- |
| Bread per minute of play | 30 | 45 | 65 | 90 | 120 |
| Dojo per hour (fully staffed) | 180 | 270 | 390 | 540 | 720 |
| Event reward, 1 / 2 / 3 stars | 20 / 35 / 60 | 30 / 50 / 85 | 45 / 75 / 125 | 60 / 100 / 170 | 80 / 135 / 225 |
| Finale win | 150 | 250 | 400 | 600 | 1,000 |

- **Clothes:** 100 to 3,000 bread. **Wild gear:** 1,500 bread or 3 ads.
- **Daily bread:** 7 steps, 50 to 300 bread, then it starts again. A missed day doesn't lose a step.
- **Missions:** 3 a day, 30 to 80 bread each, +100 for all three.
- **Sport XP:** reaching level n takes `25 × n` XP (5,225 XP from level 1 to 20). An event gives 20 / 35 / 50 XP for
  1 / 2 / 3 stars; endless gives 1 XP per 10 points. That's about 225 runs a sport to level 20, which fits the 15-hour
  target across four sports.

## 12. Ads

Ads are the game's income. They go through the platform layer: CrazyGames' SDK on the web, an ad network on phones.
Rewarded ads are always the player's choice and always give what they say.

| Rewarded ad | Gives |
| --- | --- |
| Continue | One more life in an endless run, once a run |
| Double | x2 bread from an event or from the dojo |
| Wild gear | A 3-run trial, and 1 of the 3 ads to keep it |
| Daily bread | x2 |

**Midgame ads** play only between runs, on the way back to the home screen, never in the first 3 minutes of a first
visit and never during the tutorial. Nothing needed to progress sits behind an ad.

**On phones:** a banner on menu screens, never over a run; a paid "no ads" removes midgame ads and banners, and
rewarded ads stay. Store rules: Google Play bans ads that pop up during play or unexpectedly, and games for children
may only use certified ad networks.

## 13. The front door

### 13.1 The intro (under 20 seconds, skippable, once)

Three panels, about 5 seconds each, a tap skips:

1. The mansion: the rich kid hugs a shiny Robo-Duck; the duck is put out in the rain.
2. The street: the duck slips into a storm drain.
3. The dojo: an old duck with a cane looks down at him. "Climb the tower, kid."

The camera pans up the tower and the duck is on the 3 m board: the tutorial has begun.

### 13.2 The tutorial (under 60 seconds)

1. **Dive 1.** "HOLD" (the power bar), "LET GO". The ring is big and pulls him in a little: a success, whatever happens.
2. **Dive 2.** "HOLD IN THE AIR TO SPIN", "LET GO TO STRAIGHTEN". A RIP if he gets it; a SPLAT is played for laughs and
   he tries again.
3. **Dive 3.** Free. The judges hold up their cards for the first time.
4. **Reward:** 100 bread and a party hat. The home screen opens with PLAY pulsing.

Each later sport teaches itself in its first 10 seconds: one line from the coach and a hand showing the input.

### 13.3 Screens and orientation

Both landscape (desktop, 1280×720 and up) and portrait (phones, 390×844 and up). Sports are drawn for landscape and
letterboxed on portrait with controls in the bars below; menus lay themselves out for both.

## 14. Story

A sketch, for an outline task (M9) to fill in. Scenes are 2 or 3 comic panels, under 15 seconds, skippable, at a
place's opening and its finale.

1. **OLD DOJO.** Dumped, taken in, trained. He beats Robo-Duck in the dojo's little race; the kid isn't even there.
2. **HARBOR.** The kid comes to the harbor race with an upgraded Robo-Duck. The Captain teaches him the water.
3. **NEON.** Night racing. Night Duck cheats; El Grande teaches him to stand his ground.
4. **GOLDEN.** The mansion side of town. Golden Beak is the kid's cousin's duck. Ace teaches him speed.
5. **ROBO LAB.** The triathlon final against Robo-Duck MAX. He wins. The kid asks him back; he chooses the dojo, and
   becomes its newest coach.

After the ending: PRO events, endless, the weekly challenge, the dojo, VERSUS.

## 15. VERSUS (milestone M11)

- **Ghost races:** race against a recording of a real player's run. A small server stores runs.
- **WRESTLE online, 1 against 1:** best of 3, through CrazyGames rooms and invite links. Ranked fights switch off the
  skill tree and wild gear. Chat off, or quick-chat stickers only.
- **Ranks and seasons:** after both work.

## 16. Settings and accessibility

Sound, music, vibration, reduced motion (less shake, no flashes), swap the two buttons' sides, colour-blind-safe tells
(every warning has a shape as well as a colour), and text size for menus.

## 17. What to measure

The questions launch must answer, for the play-stats work (`ANALYTICS.md` in the demo has the pattern):

- How many new players finish the intro, the tutorial, the first event, place 1?
- How long is a session, and how many runs are in it?
- Do they come back the next day? Does collecting the dojo bring them back?
- Which events do they fail most (difficulty spikes)? Where do they quit?
- Which ads do they choose, and do wild gear trials turn into keeps?

# Duck Dunk Diving: art guide for the remake

Planned 14 December 2026. The remake's art is **a mix**: most of it drawn by code in the demo's style, and the key
characters, the story panels, the logo and the thumbnail drawn by hand. Both must look like one game.

## 1. The look

- **Thick ink outlines** round every shape: `#1a1420`. About 7 px round big shapes at the demo's scale, 3 px for
  details (cracks, feathers, folds).
- **Flat colours**, with at most one darker tone for the side in shadow. No gradients on characters or props (skies
  are the exception: bands of flat colour).
- **Wobbly, hand-drawn lines**: outlines waver a little, like a mouse in MS Paint. Never ruler-straight.
- **No anti-aliasing**: hard pixel edges, scaled with nearest-neighbour.
- **Big shapes, few details.** A sprite reads at a glance on a phone.
- **Slapstick faces**: big eyes, clear expressions (normal, determined, dizzy, scared, proud).

## 2. Colours

Taken from the demo's art (`demo/assets/` and `tools/art_kit.py`).

| Use | Colours |
| --- | --- |
| Ink (outlines, text) | `#1a1420` |
| The duck | body `#ffd63a`, wing `#f4b21e`, beak and feet `#ff8c1c`, belly `#ffec8c` |
| Sunset sky, top to bottom | `#3a4092` `#5c52aa` `#9660b4` `#e0709a` `#f89270` `#ffba66` |
| Night sky (neon) | `#0e0e28` `#141438` `#1c1a46` `#282056` `#382868` `#50347c` |
| City | buildings `#8a66ae` `#aa82c6` `#705296`, lit windows `#ffda80` |
| Rooftop blocks | `#664a8e` `#5a4280` `#7e5ea4` `#48346a` |
| Brick wall | `#b65c4c` `#8c4038`, concrete `#c4bcc6` |
| Pool water | `#448c8c` `#56a29a` `#36767c` |
| Dojo | red `#cc483e`, wood `#c4844c`, plaster `#b0a0b4`, rust `#c46434` |
| Menus | panel `#f8f0dc` on ink, highlight duck yellow, good `#8fd17a`, warning `#e04a42` |

Other duck colours (snow, bubblegum, ocean, mallard, golden, ninja, swamp) are in the `SKINS` table in the art kit.

## 3. Sizes

- The game's world is drawn for a **1280×720** view; the art is at that scale. The duck standing is **200×176 px**,
  Robo-Duck **220×220 px**.
- **Hand-drawn art is made at twice that size** (the duck about 400 px tall) and scaled down by the pack script, so it
  stays sharp on phones with dense screens.
- Each sprite has an **anchor**: where it stands or turns (feet on the ground, the middle of a body). The pack script
  keeps it.

## 4. What is drawn how

**By code** (the art kit, Sonnet writes the drawing code):

- Everything in the sports: ducks in all poses and colours, clothes, props, hazards, pickups, effects.
- Backgrounds: skies, cities, walls, pools, rooftops, and the four places the demo has (old, harbor, neon, gold).
- Wild gear worlds: clouds, the open sea, Halloween town, the longboat, space, the ice rink.
- The dojo's stations, at each level, and the students.
- Menu icons.

**By hand** (you, or an artist):

| What | Where it's used | Milestone |
| --- | --- | --- |
| The logo | Boot, home, thumbnail | M9 |
| The duck, big and expressive (4 to 6 poses) | Story panels, results, the closet | M9 |
| The old duck, the Captain, El Grande, Ace (faces and one pose each) | Coach lines, story | M9 |
| Robo-Duck, Robo-Duck MAX, Pink Panic, Night Duck, Golden Beak (faces) | Rival cards, story | M9 |
| The rich kid | Story | M9 |
| Three judges holding cards | DIVE results | M2 (a code-drawn version first) |
| The story panels: the intro's 3, and 2 or 3 per chapter | Intro, chapter scenes | M9 |
| The ROBO LAB place | Place 5 | M10 |
| Thumbnail and cover | CrazyGames listing | M10 (sizes from CrazyGames' portal at the time) |

Code-drawn stand-ins come first, so nothing waits for hand-drawn art.

## 5. Drawing by hand to match

- A transparent PNG, twice the game's size (section 3).
- Outlines in ink `#1a1420`, about 14 px at that size (7 px in the game), a little wobbly.
- Colours from section 2 only. Shade with one darker tone, no soft brushes, no gradients, no blur.
- Hard edges: turn off anti-aliasing in the drawing tool if it can.
- Name files `art/hand/<what>_<pose>.png` in lowercase, such as `duck_cheer.png`, `coach_captain_face.png`.
- Put a cross where the anchor should be in a copy named `<file>.anchor.png`, or list it in `art/hand/anchors.json`.

## 6. The pipeline

```
demo/assets/*.png + manifest.js  ──┐
art/kit/ (Python: new sprites)   ──┼──►  art/pack.py  ──►  game/public/assets/<atlas>.png + .json
art/hand/*.png (+ anchors)       ──┘
```

- `npm run art` runs `art/pack.py`: it draws the kit's sprites, reads the demo's sheets and frames, scales hand-drawn
  PNGs to the game's size, and packs everything into Phaser atlases (by group: ducks, clothes, sports, places, menus).
- The art kit needs Python 3 with Pillow and NumPy.
- Some of the demo's art can no longer be redrawn by the kit (the sun, clouds, rings and splashes, Robo-Duck, the kid,
  the comic backgrounds): the pack script reuses those from the demo's PNG sheets as they are.
- A test checks that every sprite the game asks for is in an atlas.

## 7. Original designs only

Every character, item and place is the game's own. A nod to something well known is fine (an astronaut's suit, a
goalie mask, a witch's hat); a copy of another game's or film's character, logo or look is not. This keeps the game
acceptable to CrazyGames and safe to sell.

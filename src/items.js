/* Duck Dunk Diving - everything the duck can wear. One row here is one card in the shop.
   A new item: draw the sprite '<slot>_<id>' in tools/make_art.py (a new duck is a row in its SKINS table),
   then add a row. The README has the recipe, tools/check.html finds rows without a drawing. */
(function () {
  'use strict';
  const D = window.DDD;
  // one shop tab each. none: the card that takes the thing off again (the duck always has a skin)
  D.SLOTS = [
    { id: 'hat', tab: 'HATS', none: 'NO HAT' },
    { id: 'face', tab: 'FACE', none: 'NOTHING' },
    { id: 'neck', tab: 'NECK', none: 'NOTHING' },
    { id: 'back', tab: 'GEAR', none: 'NOTHING' },
    { id: 'skin', tab: 'DUCKS' },
  ];
  // price: bread. need: not for sale but earned, as soon as a game's counter `stat` reaches n.
  D.ITEMS = [
    { slot: 'hat', id: 'party', name: 'PARTY', price: 25 },
    { slot: 'hat', id: 'swimcap', name: 'SWIM CAP', price: 60 },
    { slot: 'hat', id: 'pirate', name: 'PIRATE', price: 120 },
    { slot: 'hat', id: 'crown', name: 'CROWN', price: 250 },
    { slot: 'hat', id: 'propeller', name: 'PROPELLER', price: 400 },
    { slot: 'hat', id: 'headband', name: 'HEADBAND', need: { stat: 'dunks', n: 25, text: 'DUNKS' } },
    { slot: 'hat', id: 'helmet', name: 'HELMET', need: { stat: 'flips', n: 25, text: 'FLIPS' } },
    { slot: 'hat', id: 'laurel', name: 'LAUREL', need: { stat: 'race_wins', n: 1, text: 'RACE WIN' } },

    { slot: 'face', id: 'shades', name: 'SHADES', price: 40 },
    { slot: 'face', id: 'snorkel', name: 'SNORKEL', price: 90 },
    { slot: 'face', id: 'mask', name: 'MASK', need: { stat: 'ringouts', n: 25, text: 'RING-OUTS' } },

    { slot: 'neck', id: 'bowtie', name: 'BOW TIE', price: 50 },
    { slot: 'neck', id: 'medal', name: 'MEDAL', need: { stat: 'perfect', n: 10, text: 'PERFECTS' } },

    { slot: 'back', id: 'cape', name: 'CAPE', price: 150 },
    { slot: 'back', id: 'rocket', name: 'ROCKET', price: 350 },

    { slot: 'skin', id: 'yellow', name: 'CLASSIC', price: 0 },
    { slot: 'skin', id: 'white', name: 'SNOW', price: 40 },
    { slot: 'skin', id: 'pink', name: 'BUBBLEGUM', price: 75 },
    { slot: 'skin', id: 'blue', name: 'OCEAN', price: 75 },
    { slot: 'skin', id: 'mallard', name: 'MALLARD', price: 150 },
    { slot: 'skin', id: 'ninja', name: 'NINJA', price: 200 },
    { slot: 'skin', id: 'gold', name: 'GOLDEN', price: 500 },
    { slot: 'skin', id: 'swamp', name: 'SWAMP', need: { stat: 'dodges', n: 50, text: 'DODGES' } },
  ];
})();

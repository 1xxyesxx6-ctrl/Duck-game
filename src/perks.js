/* Duck Dunk Diving - gear that changes how the duck plays. A worn item with a row here helps in one game (or brings bread
   in all of them). The games ask D.perks.get('<effect>') for the sum of what he wears, or D.perks.save('<item>') once a
   run for a knock the item takes for him. Ducks (skins) stay just for looks. */
(function () {
  'use strict';
  const D = window.DDD, W = D.world, AU = D.audio;
  // icon: the corner of the shop card (a game's icon, or bread). fx: effect: amount
  D.PERKS = {
    propeller: { icon: 'ic_fly', text: '+1 FLAP IN DIVE', fx: { flaps: 1 } },
    headband: { icon: 'ic_fly', text: 'SLOWER POWER BAR IN DIVE', fx: { steady: 0.18 } },
    cape: { icon: 'ic_fly', text: 'BIGGER RING IN DIVE', fx: { zone: 0.15 } },
    medal: { icon: 'ic_fly', text: 'EASIER PERFECTS IN DIVE', fx: { perfect: 0.3 } },
    swimcap: { icon: 'ic_swim', text: 'SLIMMER IN SWIM', fx: { slim: 0.14 } },
    snorkel: { icon: 'ic_swim', text: '1 FREE BONK IN SWIM', fx: { save: 1 } },
    helmet: { icon: 'ic_bike', text: 'SAVES 1 BAD LANDING IN BIKE', fx: { save: 1 } },
    rocket: { icon: 'ic_bike', text: 'FASTER PEDALS IN BIKE', fx: { push: 0.25 } },
    mask: { icon: 'ic_wrestle', text: 'LONGER DIZZY IN WRESTLE', fx: { dizzy: 0.25 } },
    laurel: { icon: 'ic_race', text: 'SLOWER ROBO-DUCK IN RACE', fx: { robo: 0.05 } },
    party: { icon: 'bread', text: '+10% BREAD', fx: { bread: 0.1 } },
    shades: { icon: 'bread', text: '+10% BREAD', fx: { bread: 0.1 } },
    bowtie: { icon: 'bread', text: '+10% BREAD', fx: { bread: 0.1 } },
    pirate: { icon: 'bread', text: '+20% BREAD', fx: { bread: 0.2 } },
    crown: { icon: 'bread', text: '+30% BREAD', fx: { bread: 0.3 } },
  };
  const worn = () => {
    const wear = D.kit.SAVE.wear, out = [];
    for (const slot in wear) if (D.PERKS[wear[slot]]) out.push(wear[slot]);
    return out;
  };
  D.perks = {
    worn: worn,
    // the sum of one effect over everything he wears
    get(fx) { return worn().reduce((n, id) => n + (D.PERKS[id].fx[fx] || 0), 0); },
    // a knock the item takes for him, once a run: true when it did (then the game carries on as if nothing happened)
    save(id, x, y) {
      const R = D.kit.R, used = R.saved || (R.saved = {});
      if (worn().indexOf(id) < 0 || used[id]) return false;
      used[id] = true;
      AU.play('buy');
      W.sparkles(x, y, 10);
      W.pop('SAVED!', x + 40, y + 140, 80, '#ffd640', 0.9);
      if (D.emit) D.emit('perk', { item: id });
      return true;
    },
  };
})();

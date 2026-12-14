// worst cases: after a smash, can a hop at the ramp's top still make the gap? (numbers as in bike.js)
const GRAV = 950, HOPV = 520, LIPHOP = 0.5, ramps = [[240, 95], [240, 150], [230, 215]], AXLE = 55, LEDGE = 46;
const lean = (k) => Math.atan2(ramps[k][1], ramps[k][0]);
function reach(k, v, rise, extra) {     // how far he flies off ramp k at v (extra: added to vy), down to a roof `rise` higher
  const vy = v * Math.sin(lean(k)) + (extra || 0), vx = v * Math.cos(lean(k));
  return vx * (vy + Math.sqrt(vy * vy + 2 * GRAV * (ramps[k][1] - rise))) / GRAV;
}
const pace = 760;
for (const smash of [0.55, 0.45, 0.4]) for (const hard of [0.5, 1]) {
  const need = pace * (0.68 + (0.95 - 0.68) * hard);
  // after a smash at the last place a box can be (660 px before the lip), pedalling all the way
  const v = Math.min(pace, Math.sqrt((smash * pace) ** 2 + 2 * 230 * 660));
  let worst = Infinity, worstHop = Infinity;
  for (const k of [0, 1, 2]) for (const rise of [-130, 0, 80]) {
    const gap = reach(k, need, rise) - 50;          // as spawn sizes it
    // he makes it if his front wheel gets over the edge less than LEDGE under it: about, the gap less a bit
    worst = Math.min(worst, reach(k, v, rise) - gap);
    worstHop = Math.min(worstHop, reach(k, v, rise, HOPV * LIPHOP) - gap);
  }
  console.log('smash', smash, 'hard', hard, 'v at lip', Math.round(v), '(', (v / pace).toFixed(2), 'of top) need', Math.round(need),
    '| margin without hop', Math.round(worst), 'with a hop at the top', Math.round(worstHop));
}

// where he comes down on the next roof at top speed (no hop), past its start, for each ramp, rise and hardness
const GRAV = 950, ramps = [[240, 95], [240, 150], [230, 215]];
const lean = (k) => Math.atan2(ramps[k][1], ramps[k][0]);
function reach(k, v, rise) { const vy = v * Math.sin(lean(k)), vx = v * Math.cos(lean(k)); return vx * (vy + Math.sqrt(vy * vy + 2 * GRAV * (ramps[k][1] - rise))) / GRAV; }
for (const hard of [0, 0.5, 1]) {
  const pace = hard ? 760 : 575, need = pace * (0.68 + 0.27 * hard);
  let worst = 0;
  for (const k of [0, 1, 2]) for (const rise of [-130, 0, 80]) worst = Math.max(worst, reach(k, pace, rise) - (reach(k, need, rise) - 50));
  const first = worst + 0.6 * pace;
  console.log('hard', hard, 'lands up to', Math.round(worst), 'past the start; first box at', Math.round(first), '; roof needs', Math.round(first + 84 + 240 + 420), 'px =', ((first + 84 + 240 + 420) / 192).toFixed(1), 'cols');
}

const SPIN_PERIODS = [19, 22, 18, 24, 26];

export function coreSatellitePose(index, seconds, { reducedMotion, short, portrait }) {
  const phase = index * 72;
  if (reducedMotion) return { turn: phase, x: 0, y: 0 };
  const turn = seconds * 360 / SPIN_PERIODS[index];
  const drift = seconds * (.69 + index * .047) + index * 1.36;
  const lift = short ? 2.3 : portrait ? 3.4 : 5;
  return {
    turn: phase + (index % 2 ? 1 : -1) * (turn + 4 * Math.sin(turn * Math.PI / 180)),
    x: Math.sin(drift * .73) * lift * .35,
    y: (Math.sin(drift) * .85 + Math.sin(drift * 2.1) * .15) * lift,
  };
}

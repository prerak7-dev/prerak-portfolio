export function coreSatellitePose(index, seconds, { reducedMotion, short, portrait }) {
  if (reducedMotion) return { x: 0, y: 0 };
  const drift = seconds * (.69 + index * .047) + index * 1.36;
  const lift = short ? 2.3 : portrait ? 3.4 : 5;
  return {
    x: Math.sin(drift * .73) * lift * .35,
    y: (Math.sin(drift) * .85 + Math.sin(drift * 2.1) * .15) * lift,
  };
}

export function celestialMist(color, density = '100%') {
  const vapor = weight => `color-mix(in srgb, ${color} calc(${density} * ${weight}), transparent)`;
  return [
    `radial-gradient(ellipse 57% 47% at 38% 48%, ${vapor(.87)} 18%, transparent 100%)`,
    `radial-gradient(ellipse 54% 36% at 62% 62%, ${vapor(.65)} 14%, transparent 100%)`,
    `radial-gradient(ellipse 43% 32% at 34% 34%, ${vapor(.53)} 4%, transparent 100%)`,
  ];
}

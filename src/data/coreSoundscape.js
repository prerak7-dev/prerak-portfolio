export const CORE_SOUND_ROOT = 'audio/cores-v1/';

const voices = Object.freeze({
  belief: .51, courage: .53, wonder: .49,
  gratitude: .42, knowledge: .41, kindness: .43, hope: .42, love: .5,
});

export const CORE_VOICE_IDS = Object.keys(voices);

// Roots below the existing choral voicings: D1, A1, E1 and B0.
const roots = {
  belief: 36.71, courage: 55, wonder: 36.71, gratitude: 36.71,
  knowledge: 41.20, kindness: 30.87, hope: 55, love: 36.71,
};

export function coreHarmonyCue(name, pan = 0) {
  if (!Object.hasOwn(voices, name)) return null;
  return { kind: name, level: voices[name], bassHz: roots[name], pan: Math.max(-.45, Math.min(.45, pan)), cutoff: 6800 };
}

export const CORE_SOUND_ROOT = 'audio/cores-v1/';

const voices = Object.freeze({
  belief: .51, courage: .53, wonder: .49,
  gratitude: .42, knowledge: .41, kindness: .43, hope: .42, love: .5,
});

export const CORE_VOICE_IDS = Object.keys(voices);

export function coreHarmonyCue(name, pan = 0) {
  if (!Object.hasOwn(voices, name)) return null;
  return { kind: name, level: voices[name], pan: Math.max(-.45, Math.min(.45, pan)), cutoff: 6800 };
}

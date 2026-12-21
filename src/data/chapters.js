import { deepFreeze } from '../security/contentSecurity.js';

// The renderer addresses paintings, not chapters. Education and Experience
// share one physical landscape, including its motion, lighting and sounds.
export const PAINTINGS = Object.freeze(['gateway', 'cores', 'systems', 'chronology', 'field', 'surface']);

const chapters = [
  {
    id: 'intro',
    painting: 'gateway',
    navLabel: 'Home',
    eyebrow: 'The threshold',
    title: 'Systems built for the worlds behind the screen.',
    bearing: 'The Far Shore',
    guide: 'At seventeen I went looking for a word that would part the sea. I had a good pair of boots and a very poor opinion of boats.',
  },
  {
    id: 'cores',
    painting: 'cores',
    navLabel: 'Cores',
    eyebrow: 'Engineering centers',
    title: 'Cores',
    bearing: 'The First Spell',
    guide: 'Three suns rose. In their light I saw a boy stranded on the rocks. For all my fine words, I was afraid of the water. I waded in.',
  },
  {
    id: 'projects',
    painting: 'systems',
    navLabel: 'Portfolio Projects',
    eyebrow: 'Engineering systems',
    title: 'Portfolio Projects',
    bearing: 'A Boat of Ash',
    guide: 'My first boat sank. The second went round in circles. The boy, who had been watching, suggested a second oar.',
  },
  {
    id: 'education',
    painting: 'chronology',
    navLabel: 'Education',
    eyebrow: 'Learning record',
    title: 'A foundation that keeps moving.',
    bearing: 'The Name of the Wind',
    guide: 'Before we set out, an old woman taught me the names of twelve winds. It took a winter to hear the thirteenth, the breath before a storm.',
  },
  {
    id: 'professional',
    painting: 'chronology',
    navLabel: 'Experience',
    eyebrow: 'Professional record',
    title: 'Production work, traced through time.',
    bearing: 'The Crossing',
    guide: 'I heard it just in time to lower the sail. For six hours we rowed, he and I, until I could tell from the pull of his oar when he needed to rest.',
  },
  {
    id: 'personal',
    painting: 'field',
    navLabel: 'Hobbies',
    eyebrow: 'Outside the system',
    title: 'Hobbies',
    bearing: 'The Music of Reeds',
    guide: 'Years passed. I could call the wind by name. Most evenings I let it play through the reeds and tried to follow on my flute.',
  },
  {
    id: 'contact',
    painting: 'surface',
    navLabel: 'Contact',
    eyebrow: 'The next transmission',
    title: 'Build the next system together.',
    bearing: 'The Keeper',
    guide: 'Tonight a young man writes to ask how to part the sea. I light the beacon, fold his letter into my coat and go down to meet him.',
  },
];

export const spatialChapters = chapters.map((chapter, index) => ({
  ...chapter, index: String(index).padStart(2, '0'),
}));
deepFreeze(spatialChapters);

export const CHAPTER_SCENE_INDICES = Object.freeze(chapters.map(({ painting }) => PAINTINGS.indexOf(painting)));
export const SCENE_BY_CHAPTER = Object.freeze(Object.fromEntries(
  chapters.map(({ id }, i) => [id, CHAPTER_SCENE_INDICES[i]]),
));

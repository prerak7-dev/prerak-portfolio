import {
  developerPipelineSteps,
  educationTimeline,
  personalProjects,
  pluginAnimPlacement,
  pluginDebugChecks,
  pluginWorkflowSteps,
  professionalTimeline,
  projectStacks,
  projects,
  stackGroups,
  telemetryArchitectureSteps,
  telemetryScaleNotes,
} from './portfolioData.js';
import { deepFreeze } from '../security/contentSecurity.js';

export const spatialChapters = [
  {
    id: 'intro',
    index: '00',
    navLabel: 'Home',
    eyebrow: 'The threshold',
    title: 'Systems built for the worlds behind the screen.',
    bearing: 'The Far Shore',
    guide: 'At seventeen I went looking for a word that would part the sea. I had a good pair of boots and a very poor opinion of boats.',
  },
  {
    id: 'cores',
    index: '01',
    navLabel: 'Cores',
    eyebrow: 'Engineering centers',
    title: 'Cores',
    bearing: 'The First Spell',
    guide: 'Three suns rose. In their light I saw a boy stranded on the rocks. For all my fine words, I was afraid of the water. I waded in.',
  },
  {
    id: 'projects',
    index: '02',
    navLabel: 'Portfolio Projects',
    eyebrow: 'Engineering systems',
    title: 'Portfolio Projects',
    bearing: 'A Boat of Ash',
    guide: 'My first boat sank. The second went round in circles. The boy, who had been watching, suggested a second oar.',
  },
  {
    id: 'education',
    index: '03',
    navLabel: 'Education',
    eyebrow: 'Learning record',
    title: 'A foundation that keeps moving.',
    bearing: 'The Name of the Wind',
    guide: 'Before we set out, an old woman taught me the names of twelve winds. It took a winter to hear the thirteenth, the breath before a storm.',
  },
  {
    id: 'professional',
    index: '04',
    navLabel: 'Experience',
    eyebrow: 'Professional record',
    title: 'Production work, traced through time.',
    bearing: 'The Crossing',
    guide: 'I heard it just in time to lower the sail. For six hours we rowed, he and I, until I could tell from the pull of his oar when he needed to rest.',
  },
  {
    id: 'personal',
    index: '05',
    navLabel: 'Hobbies',
    eyebrow: 'Outside the system',
    title: 'Hobbies',
    bearing: 'The Music of Reeds',
    guide: 'Years passed. I could call the wind by name. Most evenings I let it play through the reeds and tried to follow on my flute.',
  },
  {
    id: 'contact',
    index: '06',
    navLabel: 'Contact',
    eyebrow: 'The next transmission',
    title: 'Build the next system together.',
    bearing: 'The Keeper',
    guide: 'Tonight a young man writes to ask how to part the sea. I light the beacon, fold his letter into my coat and go down to meet him.',
  },
];

export const projectArchitectures = {
  pipeline: {
    label: 'Asynchronous motion pipeline',
    description: 'A developer-readable path from source motion to a validated Unreal import artifact.',
    steps: developerPipelineSteps,
    notes: [
      'Kafka keeps slow transforms off the ingest request path.',
      'Redis makes progress, retries, and failures inspectable.',
      'The JSON boundary isolates backend processing from Unreal authoring.',
    ],
  },
  plugin: {
    label: 'Additive Unreal runtime',
    description: 'A short-lived procedural action layer that remains separate from the locomotion state machine.',
    steps: pluginWorkflowSteps,
    placement: pluginAnimPlacement,
    notes: pluginDebugChecks,
    command: 'aegis.Motion.DebugProceduralDriver 0',
  },
  telemetry: {
    label: 'Realtime telemetry intelligence',
    description: 'A local-to-production path from synthetic game events to incidents, evidence, and scaling decisions.',
    steps: telemetryArchitectureSteps,
    notes: telemetryScaleNotes,
  },
};

export const spatialThemes = [
  { id: 'default', label: 'Monochrome', short: 'M', atmosphere: 'Windblown sand' },
  { id: 'fall', label: 'Fall', short: 'F', atmosphere: 'Autumn leaf drift' },
  { id: 'spring', label: 'Spring', short: 'S', atmosphere: 'Leaves and blossoms' },
  { id: 'winter', label: 'Winter', short: 'W', atmosphere: 'Tundra snowfall' },
];

export const spatialWeather = [
  { id: 'clear', label: 'Dust' },
  { id: 'cloud', label: 'Haze' },
  { id: 'rain', label: 'Rain' },
  { id: 'storm', label: 'Storm' },
  { id: 'snow', label: 'Snow' },
];

export const spatialPortfolio = {
  projects,
  professionalTimeline,
  educationTimeline,
  personalProjects,
  stackGroups,
  projectStacks,
};

deepFreeze(spatialChapters);
deepFreeze(projectArchitectures);
deepFreeze(spatialThemes);
deepFreeze(spatialWeather);
deepFreeze(spatialPortfolio);

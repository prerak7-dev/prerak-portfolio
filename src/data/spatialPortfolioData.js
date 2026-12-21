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

export { spatialChapters } from './chapters.js';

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

deepFreeze(projectArchitectures);
deepFreeze(spatialThemes);
deepFreeze(spatialWeather);
deepFreeze(spatialPortfolio);

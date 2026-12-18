import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ExternalLink, FileText, GitBranch, Layers, ListChecks, Play, X } from 'lucide-react';
import { PassageCarousel } from './PassageCarousel.jsx';
import { caseStudyFaceAsset, caseStudySurface, onCaseStudySurface } from '../data/caseStudyArt.js';
import { isLightAppearance } from '../data/themeAppearance.js';
import { projectArchitectures, spatialPortfolio } from '../data/spatialPortfolioData.js';
import { getSafeLinkProps } from '../security/contentSecurity.js';
import { caseStudyLens } from '../state/caseStudyLens.js';
import { changeTextContent } from '../utils/changeTextContent.js';
import { useCaseStudyDock } from '../hooks/useCaseStudyDock.js';
import { SatelliteGlobe } from './SatelliteGlobe.jsx';

const base = import.meta.env.BASE_URL;
const MODES = [[FileText, 'Overview'], [ListChecks, 'Evidence'], [GitBranch, 'Topology'], [Layers, 'Stack']];
const satellites = spatialPortfolio.projects;
const aegisDemo = 'https://codespaces.new/prerak7-dev/prerak-portfolio?quickstart=1&devcontainer_path=.devcontainer%2Faegis-demo%2Fdevcontainer.json';

function getPassages(project, mode) {
  const architecture = projectArchitectures[project.architectureKey];
  if (mode === 'Overview') return [[project.eyebrow, project.summary], ['Systems', project.tags.join(' / ')]];
  if (mode === 'Evidence') return [...project.caseStudy, ['Highlights', project.bullets]];
  if (mode === 'Stack') return (spatialPortfolio.projectStacks[project.architectureKey] || [])
    .map(([title, items]) => [title, items.join(' / ')]);
  return [
    ...architecture.steps,
    ...(architecture.placement ? [['Anim Blueprint', architecture.placement]] : []),
    ['Implementation', architecture.notes],
    ...(architecture.command ? [['Runtime visibility', architecture.command]] : []),
  ];
}

function ReadingFace({ project, mode, onMode, onClose, titleRef }) {
  const repo = project.actions[0].href;
  const controls = useRef(null);
  useLayoutEffect(() => {
    const group = controls.current;
    const button = group.querySelector('[aria-pressed="true"]');
    const marker = group.querySelector('.case-mode-marker');
    const place = () => {
      marker.style.transform = `translate(${button.offsetLeft}px, ${button.offsetTop + button.offsetHeight - 5}px) scaleX(${button.offsetWidth})`;
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(group);
    observer.observe(button);
    return () => observer.disconnect();
  }, [mode]);
  return <>
    <header className="case-engraving-heading">
      <div>
        <p className="case-folio">CASE STUDY / {project.number}</p>
        <h3 ref={titleRef} tabIndex={-1} id="case-engraving-title">{project.title}</h3>
      </div>
      <button type="button" className="case-icon-button case-close" aria-label="Close case study" title="Close case study" onClick={onClose}>
        <X aria-hidden="true" />
      </button>
    </header>
    <div className="case-index-controls" ref={controls} role="group" aria-label="Passages">
      {MODES.map(([Icon, label]) =>
        <button key={label} type="button" aria-label={label} title={label} aria-pressed={mode === label} onClick={() => onMode(label)}>
          <Icon aria-hidden="true" /><span>{label}</span>
        </button>)}
      <span className="case-mode-marker" aria-hidden="true" data-contour-visual />
    </div>
    <div className="case-passages" data-mode={mode}>
      <PassageCarousel title={`${project.title}: ${mode}`}
        passages={getPassages(project, mode)} />
    </div>
    <footer className="case-engraving-footer">
      <div className="case-project-actions">
        {project.architectureKey === 'telemetry' && <a className="case-repository case-demo" href={aegisDemo}
          aria-label="Live demo (GitHub sign-in required, opens in a new tab)"
          title="Open a private GitHub Codespace using your included quota" {...getSafeLinkProps(aegisDemo)}>
          <Play aria-hidden="true" /><span>Live demo</span>
        </a>}
        <a className="case-repository" href={repo} {...getSafeLinkProps(repo)}><ExternalLink aria-hidden="true" /><span>Repository</span></a>
      </div>
    </footer>
  </>;
}

export function CaseStudyOrbit({ isActive, theme }) {
  const [target, setTarget] = useState(null);
  const [reading, setReading] = useState(null);
  const intent = useRef(null);
  const desiredMode = useRef('Overview');
  const revision = useRef(0);
  const requestFrame = useRef(0);
  const engravingRef = useRef(null);
  const titleRef = useRef(null);
  const options = useRef([]);
  const dockRef = useRef(null);
  useCaseStudyDock(dockRef, options, isActive);
  const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => {
    if (isActive) return undefined;
    revision.current++;
    cancelAnimationFrame(requestFrame.current);
    intent.current = null;
    setTarget(null);
    setReading(null);
    caseStudyLens.aim(false, performance.now(), reduced());
  }, [isActive]);

  useEffect(() => () => {
    revision.current++;
    cancelAnimationFrame(requestFrame.current);
    caseStudyLens.aim(false, performance.now(), true);
  }, []);

  const choose = (index, keyboard) => {
    if (!isActive || intent.current === index) return;
    const request = ++revision.current;
    cancelAnimationFrame(requestFrame.current);
    intent.current = index;
    desiredMode.current = 'Overview';
    setTarget(index);
    caseStudyLens.aim(true, performance.now(), reduced());
    const reveal = now => {
      if (revision.current !== request) return;
      if (caseStudyLens.sample(now) < .86) {
        requestFrame.current = requestAnimationFrame(reveal);
        return;
      }
      const switching = reading !== null;
      const scope = switching ? '.case-engraving-heading, .case-passages, .case-engraving-footer' : engravingRef.current;
      changeTextContent(() => setReading({ index, mode: desiredMode.current }), scope, {
        key: 'case-engraving', crossfade: switching,
        shouldUpdate: () => revision.current === request,
      }).then(() => {
        if (keyboard && revision.current === request) titleRef.current?.focus({ preventScroll: true });
      });
    };
    requestFrame.current = requestAnimationFrame(reveal);
  };

  const close = () => {
    if (intent.current === null) return;
    const previous = intent.current;
    const request = ++revision.current;
    intent.current = null;
    cancelAnimationFrame(requestFrame.current);
    setTarget(null);
    options.current[previous]?.focus({ preventScroll: true });
    caseStudyLens.aim(false, performance.now(), reduced());
    const retreat = () => {
      setReading(null);
    };
    if (reading) changeTextContent(retreat, engravingRef.current, {
      key: 'case-engraving', shouldUpdate: () => revision.current === request,
    });
    else retreat();
  };

  useEffect(() => {
    if (!isActive || !reading) return undefined;
    const dismiss = event => {
      if (event.defaultPrevented || event.detail === 0 || !(event.target instanceof Element)
        || event.target.closest('[data-case-engraving], .chapter-rail, button, a, input, select, textarea')) return;
      const surface = caseStudyLens.getSurface() ?? caseStudySurface(innerWidth, innerHeight,
        { left: 0, top: 0, width: innerWidth, height: innerHeight }, innerWidth < innerHeight, isLightAppearance(theme), 1);
      if (!onCaseStudySurface(surface, event.clientX, event.clientY)) close();
    };
    document.addEventListener('click', dismiss);
    return () => document.removeEventListener('click', dismiss);
  });

  const changeMode = mode => {
    if (!reading || intent.current === null || mode === desiredMode.current) return;
    desiredMode.current = mode;
    if (reading.index !== intent.current) return;
    const request = revision.current;
    changeTextContent(() => setReading({ index: reading.index, mode }), '.case-passages .chronicle-copy, .case-passages .chronicle-dots', {
      key: 'case-passage', crossfade: true,
      shouldUpdate: () => revision.current === request && desiredMode.current === mode,
    });
  };

  return <div className="case-study-orbit" data-lenis-prevent data-light={isLightAppearance(theme)} data-open={reading !== null}
    onKeyDown={event => { if (event.key === 'Escape' && intent.current !== null) { event.preventDefault(); close(); } }}>
    <div className="case-fallback-moon" aria-hidden="true" style={{ backgroundImage: `url("${base}${caseStudyFaceAsset(theme)}")` }} />
    <div ref={dockRef} className="case-project-dock">
      <h2 className="archive-chapter-title">Portfolio Projects</h2>
      <nav className="case-project-orbits" aria-label="Portfolio projects">
        {satellites.map((project, index) => <button key={project.architectureKey} type="button"
          ref={node => { options.current[index] = node; }} aria-label={project.title} aria-pressed={target === index} aria-controls="case-engraving"
          data-chapter-satellite data-project={project.architectureKey} data-harmony={['wonder', 'courage', 'knowledge'][index]}
          className="case-project-satellite" onClick={event => choose(index, event.detail === 0)}>
          <SatelliteGlobe className="case-miniature" group="projects" index={index} appearance={theme} active={isActive} />
          <span className="case-project-name" data-chapter-flight-label>{project.title}</span>
        </button>)}
      </nav>
    </div>
    <section ref={engravingRef} id="case-engraving" className="case-engraving" data-case-engraving
      aria-labelledby={reading ? 'case-engraving-title' : undefined} aria-hidden={!reading}>
      {reading && <ReadingFace project={satellites[reading.index]} mode={reading.mode} onMode={changeMode}
        onClose={close} titleRef={titleRef} />}
    </section>
  </div>;
}

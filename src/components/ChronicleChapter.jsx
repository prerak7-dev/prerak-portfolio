import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, ChevronLeft, ChevronRight, Maximize2, X } from 'lucide-react';
import { careerRecords, degreeRecord, leadershipRecords } from '../data/chronicleRecords.js';
import { educationMoon, COMPACT_READING_QUERY } from '../utils/chronicleLayout.js';
import { changeTextContent } from '../utils/changeTextContent.js';
import { getSceneAspectRatio, getSceneCoverProjection } from '../data/cinematicViewport.js';
import { readSceneImageProjection } from '../utils/cinematicGeometryRenderer.js';
import { usePortraitArtwork } from '../hooks/usePortraitArtwork.js';
import { SatelliteGlobe } from './SatelliteGlobe.jsx';

const groups = [
  { label: 'Professional', records: careerRecords, offset: 0 },
  { label: 'Leadership', records: leadershipRecords, offset: careerRecords.length },
];

function PassagePhoto({ photo, title }) {
  const viewer = useRef(null);
  const label = `View photo: ${title}`;
  return <>
    <button type="button" className="chronicle-photo" aria-label={label} title={label}
      aria-haspopup="dialog" onClick={() => viewer.current.showModal()}>
      <img src={photo.src} alt="" data-contour-visual />
      <Maximize2 aria-hidden="true" />
    </button>
    {createPortal(
      <dialog ref={viewer} className="chronicle-viewer" aria-label={title} data-lenis-prevent
        onKeyDown={event => event.stopPropagation()}
        onClick={event => { if (event.target === event.currentTarget) viewer.current.close(); }}>
        <img src={photo.src} alt={photo.alt} />
        <button type="button" aria-label="Close photo" title="Close photo" onClick={() => viewer.current.close()}>
          <X aria-hidden="true" />
        </button>
      </dialog>, document.body)}
  </>;
}

function PassageCarousel({ record }) {
  const [page, setPage] = useState(0);
  const touch = useRef(null);
  const lastWheel = useRef(-Infinity);
  const last = record.passages.length - 1;
  const step = direction => setPage(value => Math.max(0, Math.min(last, value + direction)));
  const keyDown = event => {
    const delta = { ArrowLeft: -1, ArrowUp: -1, PageUp: -1, ArrowRight: 1, ArrowDown: 1, PageDown: 1 };
    if (event.key === 'Home') setPage(0);
    else if (event.key === 'End') setPage(last);
    else if (delta[event.key]) step(delta[event.key]);
    else return;
    event.preventDefault();
    event.stopPropagation();
  };
  const wheel = event => {
    if (event.ctrlKey) return;
    const horizontal = Math.abs(event.deltaX) > Math.abs(event.deltaY);
    const delta = horizontal ? event.deltaX : event.deltaY;
    const copy = event.target.closest('.chronicle-copy');
    const now = performance.now();
    const fresh = now - lastWheel.current > 180;
    lastWheel.current = now;
    if (!horizontal && copy && (delta < 0 ? copy.scrollTop > 0 : copy.scrollTop + copy.clientHeight < copy.scrollHeight - 1)) return;
    if (fresh && delta) step(Math.sign(delta));
  };
  const swipe = event => {
    const start = touch.current;
    touch.current = null;
    if (!start || !event.changedTouches.length) return;
    const dx = start.clientX - event.changedTouches[0].clientX;
    const dy = start.clientY - event.changedTouches[0].clientY;
    if (Math.abs(dx) > Math.max(30, Math.abs(dy))) step(Math.sign(dx));
    else if (Math.abs(dy) > 36 && Math.abs(dy) > Math.abs(dx)) {
      const copy = event.target.closest('.chronicle-copy');
      if (!copy || copy.scrollHeight <= copy.clientHeight) step(Math.sign(dy));
    }
  };
  return <div className="chronicle-carousel" role="region" aria-roledescription="carousel"
    aria-label={record.title} tabIndex={0} onKeyDown={keyDown} onWheel={wheel}
    onTouchStart={event => { touch.current = event.touches.length === 1 ? event.touches[0] : null; }}
    onTouchEnd={swipe} onTouchCancel={() => { touch.current = null; }}>
    <button type="button" className="chronicle-arrow" aria-label="Previous passage" title="Previous passage"
      aria-disabled={page === 0} onClick={() => step(-1)}><ChevronLeft aria-hidden="true" /></button>
    <div className="chronicle-window" aria-live="polite">
      {record.passages.map(([title, body, photo], index) => (
        <section key={title} className="chronicle-passage" role="group" aria-roledescription="slide"
          aria-label={title} data-position={Math.sign(index - page)} aria-hidden={index !== page}
          inert={index !== page ? '' : undefined}>
          <span className="chronicle-glass" data-contour-visual="backing" aria-hidden="true" />
          <div className="chronicle-copy"><h4>{title}</h4><p>{body}</p></div>
          {photo && <PassagePhoto photo={photo} title={title} />}
        </section>
      ))}
    </div>
    <button type="button" className="chronicle-arrow" aria-label="Next passage" title="Next passage"
      aria-disabled={page === last} onClick={() => step(1)}><ChevronRight aria-hidden="true" /></button>
    <div className="chronicle-dots" role="group" aria-label="Choose passage">
      {record.passages.map(([title], index) => <button key={title} type="button" title={title}
        aria-label={title} aria-current={page === index ? 'step' : undefined} onClick={() => setPage(index)} />)}
    </div>
  </div>;
}

function ChronicleReading({ kind, record, readingRef, hidden, onBack }) {
  return <article ref={readingRef} className="chronicle-reading" id={`${kind}-passage`} hidden={hidden}
    aria-labelledby={`${kind}-record-title`} data-brief={!record.passages} data-lenis-prevent>
    <span className="chronicle-mist" aria-hidden="true" data-contour-visual="backing" />
    {onBack && <button type="button" className="chronicle-back" onClick={onBack}
      title="Back to roles" aria-label="Back to roles"><ArrowLeft aria-hidden="true" /></button>}
    <header className="chronicle-record-header">
      <p className="chronicle-dateline">{record.date}{record.place && ` / ${record.place}`}</p>
      <h3 id={`${kind}-record-title`}>{record.title}</h3>
      <p className="chronicle-institution">{record.institution}</p>
      {record.campus && <p className="chronicle-institution">{record.campus}</p>}
    </header>
    {record.passages && <PassageCarousel key={record.id} record={record} />}
  </article>;
}

export function ChronicleChapter({ kind, appearance, active }) {
  const experience = kind === 'experience';
  const title = experience ? 'Experience' : 'Education';
  const [selected, setSelected] = useState(null);
  const [compact, setCompact] = useState(() => matchMedia(COMPACT_READING_QUERY).matches);
  const current = selected ?? (compact ? null : careerRecords[1]);
  const trigger = useRef(null);
  const [degreeOpen, setDegreeOpen] = useState(true);
  const root = useRef(null);
  const reading = useRef(null);
  const latest = useRef({ active, selected, degreeOpen });
  const intent = useRef(0);
  latest.current = { active, selected, degreeOpen };
  const portrait = usePortraitArtwork();
  useLayoutEffect(() => {
    if (!experience) return;
    const query = matchMedia(COMPACT_READING_QUERY);
    const resize = () => setCompact(query.matches);
    query.addEventListener('change', resize);
    return () => query.removeEventListener('change', resize);
  }, [experience]);
  useLayoutEffect(() => {
    if (!experience || !compact || !active) return;
    if (selected) reading.current.querySelector('.chronicle-back').focus({ preventScroll: true });
    else trigger.current?.focus({ preventScroll: true });
  }, [experience, compact, selected, active]);
  useLayoutEffect(() => {
    if (!active) { intent.current++; return undefined; }
    if (experience) return;
    const node = root.current;
    const image = node.closest('.archive-viewport')?.querySelector('.chronology-plate .environment-living-layer img');
    const measure = () => {
      const fallback = getSceneCoverProjection(innerWidth, innerHeight, getSceneAspectRatio(portrait));
      const matching = image?.naturalWidth && (image.naturalWidth < image.naturalHeight) === portrait;
      const projection = matching ? readSceneImageProjection(image, fallback, innerWidth) : fallback;
      const moon = educationMoon(innerWidth, innerHeight, appearance, portrait, projection);
      for (const [name, value] of Object.entries(moon)) node.style.setProperty(`--chronicle-moon-${name}`, `${value.toFixed(2)}px`);
    };
    measure();
    image?.addEventListener('load', measure);
    window.addEventListener('resize', measure, { passive: true });
    return () => {
      image?.removeEventListener('load', measure);
      window.removeEventListener('resize', measure);
    };
  }, [active, appearance, portrait, experience]);
  const choose = (record, button) => {
    const token = ++intent.current;
    if (record === current) return;
    if (button) trigger.current = button;
    changeTextContent(() => setSelected(record), compact ? root.current : reading.current, {
      key: 'career-passage',
      shouldUpdate: () => latest.current.active && token === intent.current && latest.current.selected !== record,
    });
  };
  const toggleDegree = open => {
    const token = ++intent.current;
    changeTextContent(() => setDegreeOpen(open), reading.current || root.current, {
      key: 'degree-passage',
      shouldUpdate: () => latest.current.active && token === intent.current && latest.current.degreeOpen !== open,
    });
  };
  return <div ref={root} className="chronicle-chapter" data-chronicle={kind} data-portrait={portrait}
    data-detail={experience && compact && !!current}
    onKeyDown={event => { if (experience && compact && current && event.key === 'Escape') choose(null); }}>
    <h2 className="archive-chapter-title chronicle-title">{title}</h2>
    {experience ? groups.map(({ label, records, offset }) => (
      <section className="chronicle-group" key={label} data-group={label}>
        <h3 id={`roles-${label}`}>{label}</h3>
        <ol className="chronicle-stops" aria-labelledby={`roles-${label}`}>
          {records.map((record, index) => <li className="chronicle-stop" key={record.id} data-chapter-satellite>
            <button type="button" className="chronicle-marker" aria-pressed={current === record}
              aria-controls="experience-passage" onClick={event => choose(record, event.currentTarget)}>
              <SatelliteGlobe className="chronicle-globe" group="experience" index={offset + index} appearance={appearance} active={active} />
              <span className="chronicle-marker-copy" data-chapter-flight-label data-contour-overhang="22">
                <span className="chronicle-label-mist" data-contour-visual="backing" aria-hidden="true" />
                <strong>{record.marker ?? record.title}</strong><small>{record.date}</small>
              </span>
            </button>
          </li>)}
        </ol>
      </section>
    )) : (
      <button type="button" className="chronicle-degree-marker" aria-expanded={degreeOpen}
        aria-controls="education-passage" onClick={() => toggleDegree(!degreeOpen)}>
        <span className="chronicle-label-mist" data-contour-visual="backing" aria-hidden="true" data-contour-follow />
        <span className="chronicle-degree-ring" aria-hidden="true" />
        <strong>{degreeRecord.marker}</strong><small>{degreeRecord.date}</small>
      </button>
    )}
    <ChronicleReading hidden={experience ? !current : !degreeOpen}
      onBack={experience && compact ? () => choose(null) : undefined}
      kind={kind} record={experience ? current ?? careerRecords[1] : degreeRecord} readingRef={reading} />
  </div>;
}

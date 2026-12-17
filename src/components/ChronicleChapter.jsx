import { useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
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

function ChronicleReading({ kind, record, readingRef, hidden, onBack }) {
  const [pagination, setPagination] = useState([0, 1]);
  const scroller = useRef(null);
  useLayoutEffect(() => {
    const node = scroller.current;
    if (!node) return;
    const sync = () => {
      const page = Number(node.dataset.readingPage) || 0;
      const count = Number(node.dataset.readingPages) || 1;
      setPagination(previous => previous[0] === page && previous[1] === count ? previous : [page, count]);
    };
    const observer = new MutationObserver(sync);
    observer.observe(node, { attributes: true, attributeFilter: ['data-reading-page', 'data-reading-pages'] });
    sync();
    return () => observer.disconnect();
  }, [record]);
  const [page, pages] = pagination;
  const pageBy = direction => scroller.current.dispatchEvent(new CustomEvent('contour-reading-page', {
    bubbles: true, detail: direction,
  }));
  return <article ref={readingRef} className="chronicle-reading" id={`${kind}-passage`} hidden={hidden}
    aria-labelledby={`${kind}-record-title`} data-brief={!record.passages} data-lenis-prevent>
    <span className="chronicle-mist" aria-hidden="true" data-contour-visual />
    {onBack && <button type="button" className="chronicle-back" onClick={onBack}
      title="Back to roles" aria-label="Back to roles"><ArrowLeft aria-hidden="true" /></button>}
    <header className="chronicle-record-header">
      <p className="chronicle-dateline">{record.date}{record.place && ` / ${record.place}`}</p>
      <h3 id={`${kind}-record-title`}>{record.title}</h3>
      <p className="chronicle-institution">{record.institution}</p>
      {record.campus && <p className="chronicle-institution">{record.campus}</p>}
    </header>
    {record.passages && <div ref={scroller} className="chronicle-passages contour-reading-list" data-contour-reading
      tabIndex={0} aria-label={`Passages for ${record.title}`}>
      {record.passages.map(([title, body]) => <section key={title} className="chronicle-passage">
        <h4>{title}</h4><p>{body}</p>
      </section>)}
    </div>}
    <footer className="chronicle-pager" aria-label="Reading pages" hidden={!record.passages || pages <= 1}>
      <button type="button" onClick={() => pageBy(-1)} aria-label="Previous passage" disabled={page === 0}><ArrowLeft aria-hidden="true" /></button>
      <span aria-live="polite">{page + 1} / {pages}</span>
      <button type="button" onClick={() => pageBy(1)} aria-label="Next passage" disabled={page === pages - 1}><ArrowRight aria-hidden="true" /></button>
    </footer>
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
              <span className="chronicle-marker-copy" data-chapter-flight-label>
                <strong>{record.marker ?? record.title}</strong><small>{record.date}</small>
              </span>
            </button>
          </li>)}
        </ol>
      </section>
    )) : (
      <button type="button" className="chronicle-degree-marker" aria-expanded={degreeOpen}
        aria-controls="education-passage" onClick={() => toggleDegree(!degreeOpen)}>
        <span className="chronicle-degree-ring" aria-hidden="true" />
        <strong>{degreeRecord.marker}</strong><small>{degreeRecord.date}</small>
      </button>
    )}
    <ChronicleReading hidden={experience ? !current : !degreeOpen}
      onBack={experience && compact ? () => choose(null) : undefined}
      kind={kind} record={experience ? current ?? careerRecords[1] : degreeRecord} readingRef={reading} />
  </div>;
}

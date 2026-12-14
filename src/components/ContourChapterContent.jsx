import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { useCoresCompositionLayout } from '../hooks/useCoresCompositionLayout.js';
import { changeTextContent } from '../utils/changeTextContent.js';
import { caseStudyMoonAsset } from '../data/caseStudyArt.js';
import { APPEARANCE_IDS } from '../data/themeAppearance.js';
import { coreReadings } from '../data/coreReadings.js';

const cores = coreReadings.slice(0, 3);
const satellites = coreReadings.slice(3);
const CORE_TARGETS = '.core-sun, .core-moon-button';
const isCoreTarget = node => node instanceof Element && Boolean(node.closest(CORE_TARGETS));
const isHoverPointer = event => event.pointerType === 'mouse' || event.pointerType === 'pen';
const abbreviatedIntro = [
  <>T. A. Barron&apos;s <em>Wisdom of Merlin</em> names eight magical words.</>,
  <>One holds the greatest weight in the truth of time.</>,
  <>Of the eight, three hold dearest to me.</>,
];

function CoreSatellites({ theme, isActive, selected, onSelect, onLeave, onBlur }) {
  return <div className="core-atlas">
    <svg className="core-moon-paths" aria-hidden="true" width="0" height="0">
      <defs>
        <path id="core-moon-crown-arc" d="M 13,70 A 57,57 0 0 1 127,70" />
        <path id="core-moon-heel-arc" d="M 9,70 A 61,61 0 0 0 131,70" />
      </defs>
    </svg>
    <ul className="core-satellites" aria-label="The other five foundations">
      {satellites.map(({ name, greek }, index) =>
        <li className="core-satellite" key={name} data-love={name === 'Love'} data-chapter-satellite>
          <button type="button" className="core-moon-button" id={`core-moon-${index}`}
            aria-label={`${name}, ${greek}`} aria-expanded={selected === cores.length + index} aria-controls="core-details"
            onPointerEnter={event => { if (isHoverPointer(event)) onSelect(cores.length + index, event.currentTarget); }} onPointerLeave={onLeave}
            onFocus={event => onSelect(cores.length + index, event.currentTarget)} onBlur={onBlur}
            onClick={event => onSelect(cores.length + index, event.currentTarget)}>
            <span className="core-moon-assembly" aria-hidden="true">
              <span className="core-atlas-moon" data-live-contour-art data-live-contour-follow>
                {isActive && APPEARANCE_IDS.map(appearance =>
                  <span key={appearance} className="case-miniature-skin" data-live-contour-appearance={appearance}
                    data-current={appearance === theme}>
                    <img src={`${import.meta.env.BASE_URL}${caseStudyMoonAsset(appearance)}`} alt="" width="108" height="108" draggable="false" />
                  </span>)}
              </span>
              <svg className="core-moon-caption" viewBox="0 0 140 140" data-contour-visual data-contour-follow data-chapter-flight-label>
                <text textAnchor="middle"><textPath href="#core-moon-crown-arc" startOffset="50%">{name}</textPath></text>
                <text className="core-moon-caption-greek" textAnchor="middle"><textPath href="#core-moon-heel-arc" startOffset="50%">{greek}</textPath></text>
              </svg>
            </span>
          </button>
        </li>)}
    </ul>
  </div>;
}

export function ContourCores({ isActive, theme, onSoundFocus, onContinue }) {
  const ref = useRef(null);
  const readingLayerRef = useRef(null);
  const detailRef = useRef(null);
  const introCopyRef = useRef(null);
  const desiredIntro = useRef(0);
  const [introPage, setIntroPage] = useState(0);
  const [selected, setSelected] = useState(null);
  const desired = useRef(null);
  const pendingLeave = useRef(0);
  const latest = useRef({ selected, introPage, isActive });
  latest.current = { selected, introPage, isActive, onSoundFocus };
  useCoresCompositionLayout(ref, isActive);
  useEffect(() => {
    if (!isActive) { desired.current = null; setSelected(null); desiredIntro.current = 0; setIntroPage(0); }
  }, [isActive]);
  const pageIntro = step => {
    desiredIntro.current = Math.max(0, Math.min(abbreviatedIntro.length - 1, desiredIntro.current + step));
    changeTextContent(() => setIntroPage(desiredIntro.current), introCopyRef.current, {
      key: 'cores-intro', inPlace: true,
      shouldUpdate: () => latest.current.isActive && latest.current.introPage !== desiredIntro.current,
    });
  };
  const select = useCallback((index, target) => {
    clearTimeout(pendingLeave.current);
    if (!latest.current.isActive) return;
    if (latest.current.onSoundFocus) {
      const label = coreReadings[index]?.name;
      const rect = target?.getBoundingClientRect();
      latest.current.onSoundFocus(label?.toLowerCase() ?? null, rect ? (rect.left + rect.width / 2) / innerWidth - .5 : 0);
    }
    if (desired.current === index) return;
    desired.current = index;
    const { short, portrait } = ref.current?.dataset ?? {};
    const scope = short === 'true' && portrait === 'false' ? readingLayerRef.current : detailRef.current;
    changeTextContent(() => setSelected(desired.current), scope, {
      key: 'cores-detail', inPlace: true,
      shouldUpdate: () => latest.current.isActive && latest.current.selected !== desired.current,
    });
  }, []);
  const leave = event => {
    if (isHoverPointer(event) && !isCoreTarget(event.relatedTarget)) {
      clearTimeout(pendingLeave.current);
      pendingLeave.current = window.setTimeout(() => select(null), 110);
    }
  };
  const blur = event => {
    if (!isCoreTarget(event.relatedTarget) && !event.currentTarget.matches(':hover')) select(null);
  };
  useEffect(() => {
    if (!isActive) return undefined;
    const dismiss = event => {
      if (event.key === 'Escape' && !event.defaultPrevented) select(null);
    };
    const outside = event => { if (!isCoreTarget(event.target)) select(null); };
    window.addEventListener('keydown', dismiss);
    document.addEventListener('click', outside, true);
    return () => {
      clearTimeout(pendingLeave.current);
      window.removeEventListener('keydown', dismiss);
      document.removeEventListener('click', outside, true);
    };
  }, [isActive, select]);
  const reading = coreReadings[selected];
  return <div ref={ref} data-lenis-prevent data-contour-overhang="24" className={`contour-content contour-cores ${isActive ? 'is-present' : ''}`}>
    <div ref={readingLayerRef} className="core-reading-layer" data-open={Boolean(reading)}>
      <header className="cores-chapter-heading core-ink-wash">
        <span className="core-mist-veil" aria-hidden="true" data-contour-visual />
        <div className="cores-heading-line">
          <h2 className="archive-chapter-title" data-contour-visual>Cores</h2>
          <nav className="cores-intro-pages" aria-label="Cores introduction">
            <button type="button" aria-label="Previous passage" title="Previous passage" disabled={introPage === 0} onClick={() => pageIntro(-1)}><ChevronLeft aria-hidden="true" /></button>
            <button type="button" aria-label="Next passage" title="Next passage" disabled={introPage === abbreviatedIntro.length - 1} onClick={() => pageIntro(1)}><ChevronRight aria-hidden="true" /></button>
          </nav>
        </div>
        <p className="cores-chapter-subtitle cores-intro-full" data-contour-visual>In <em>The Wisdom of Merlin</em>, the companion to his Merlin Saga, T. A. Barron explores eight words that, in his vision and mine, are the foundations of a magical life. Out of the eight, while one holds the greatest weight in the truth of time, three hold dearest to me.</p>
        <div ref={introCopyRef} className="cores-intro-compact" aria-live="polite" aria-atomic="true">
          <p className="cores-chapter-subtitle" data-contour-visual>{abbreviatedIntro[introPage]}</p>
        </div>
      </header>
      <section ref={detailRef} className="core-detail core-ink-wash" id="core-details" aria-live="polite" aria-atomic="true"
        aria-labelledby={reading ? 'core-detail-title' : undefined}>
        {reading && <>
          <span className="core-mist-veil" aria-hidden="true" data-contour-visual />
          <div className="core-detail-heading">
            <h3 id="core-detail-title" data-contour-visual>{reading.name}</h3>
            <span className="core-detail-greek" data-contour-visual>{reading.greek}</span>
          </div>
          <p className="core-detail-copy" data-contour-visual>{reading.description}</p>
          <blockquote cite={reading.source} className="core-detail-quote" data-contour-visual>{`\u201c${reading.quote}\u201d`}</blockquote>
          <p className="core-detail-credit" data-contour-visual>T. A. Barron, <cite>{reading.book}</cite></p>
        </>}
      </section>
    </div>
    <div className="core-suns" role="group" aria-label="Three foundations">
      {cores.map(({ name: title }, index) => <button key={title} id={`core-sun-${index}`} className="core-sun" type="button"
        aria-label={title} aria-expanded={selected === index} aria-controls="core-details"
        aria-describedby={`core-engraving-${index}`}
        onPointerEnter={event => { if (isHoverPointer(event)) select(index, event.currentTarget); }} onPointerLeave={leave}
        onFocus={event => select(index, event.currentTarget)} onBlur={blur} onClick={event => select(index, event.currentTarget)}>
        <span className="core-sun-face" aria-hidden="true" />
        <span className="core-sun-name"><span className="core-mist-veil" aria-hidden="true" data-contour-visual /><span data-contour-visual>{title}</span></span>
      </button>)}
      {cores.map(({ name, greek }, index) => <span key={name} id={`core-engraving-${index}`} className="core-sun-engraving" data-contour-visual>{greek}</span>)}
    </div>
    <CoreSatellites theme={theme} isActive={isActive} selected={selected} onSelect={select} onLeave={leave} onBlur={blur} />
    <footer><button className="contour-link" aria-label="Portfolio Projects" title="Portfolio Projects" onClick={onContinue}><span>Portfolio Projects</span> <ArrowRight aria-hidden="true" /></button></footer>
  </div>;
}

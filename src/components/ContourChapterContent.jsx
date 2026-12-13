import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { useCoresCompositionLayout } from '../hooks/useCoresCompositionLayout.js';
import { changeTextContent } from '../utils/changeTextContent.js';
import { caseStudyMoonAsset } from '../data/caseStudyArt.js';
import { APPEARANCE_IDS } from '../data/themeAppearance.js';

const cores = [
  ['Belief', 'Pistis', 'Trust what is possible before you can prove it.'],
  ['Courage', 'Andreia', 'Step into the unknown even when fear comes with you.'],
  ['Wonder', 'Thauma', 'Stay curious about what the familiar still has to reveal.'],
];
const satellites = [
  ['Gratitude', 'Eucharistia', 'Notice what has been given, even on days that ask more than they offer.'],
  ['Knowledge', 'Gnosis and Sophia', 'Seek what is true, and learn when and how to put it to use.'],
  ['Kindness', 'Philanthropia', 'Make the way a little easier for the next person who walks it.'],
  ['Hope', 'Elpis', 'Keep working toward a future you cannot yet see.'],
  ['Love', 'Agape', 'Care for others without making that care something they have to earn.'],
];
const CORE_TARGETS = '.core-sun, .core-moon-button';
const isCoreTarget = node => node instanceof Element && Boolean(node.closest(CORE_TARGETS));
const isHoverPointer = event => event.pointerType === 'mouse' || event.pointerType === 'pen';

function CoreSatellites({ theme, isActive, selected, onSelect, onLeave, onBlur }) {
  return <div className="core-atlas">
    <svg className="core-moon-paths" aria-hidden="true" width="0" height="0">
      <defs>
        <path id="core-moon-crown-arc" d="M 13,70 A 57,57 0 0 1 127,70" />
        <path id="core-moon-heel-arc" d="M 9,70 A 61,61 0 0 0 131,70" />
      </defs>
    </svg>
    <ul className="core-satellites" aria-label="The other five foundations">
      {satellites.map(([name, greek], index) =>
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
              <svg className="core-moon-caption" viewBox="0 0 140 140" data-contour-visual data-chapter-flight-label>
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
  const detailRef = useRef(null);
  const [selected, setSelected] = useState(null);
  const desired = useRef(null);
  const latest = useRef({ selected, isActive });
  latest.current = { selected, isActive, onSoundFocus };
  useCoresCompositionLayout(ref, isActive);
  useEffect(() => {
    if (!isActive) { desired.current = null; setSelected(null); }
  }, [isActive]);
  const select = useCallback((index, target) => {
    if (!latest.current.isActive) return;
    if (latest.current.onSoundFocus) {
      const label = index === null ? null : (cores[index] ?? satellites[index - cores.length])[0];
      const rect = target?.getBoundingClientRect();
      latest.current.onSoundFocus(label?.toLowerCase() ?? null, rect ? (rect.left + rect.width / 2) / innerWidth - .5 : 0);
    }
    if (desired.current === index) return;
    desired.current = index;
    changeTextContent(() => setSelected(desired.current), detailRef.current, {
      key: 'cores-detail',
      shouldUpdate: () => latest.current.isActive && latest.current.selected !== desired.current,
    });
  }, []);
  const leave = event => {
    if (isHoverPointer(event) && !isCoreTarget(event.relatedTarget)) select(null);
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
      window.removeEventListener('keydown', dismiss);
      document.removeEventListener('click', outside, true);
    };
  }, [isActive, select]);
  const moonIndex = selected === null ? -1 : selected - cores.length;
  const moon = satellites[moonIndex];
  return <div ref={ref} data-lenis-prevent className={`contour-content contour-cores ${isActive ? 'is-present' : ''}`}>
    <header className="cores-chapter-heading core-ink-wash">
      <span className="core-mist-veil" aria-hidden="true" data-contour-visual />
      <h2 data-contour-visual>Cores</h2>
      <p className="cores-chapter-subtitle" data-contour-visual>T.A. Barron in his books under <em>The Merlin Saga</em>, illustrates the essence of eight words that, in his vision and mine, are the foundations of a magical life. Out of the eight, while one holds the greatest weight in the truth of time, three hold dearest to me.</p>
    </header>
    <div className="core-suns" role="group" aria-label="Three foundations">
      {cores.map(([title], index) => <button key={title} id={`core-sun-${index}`} className="core-sun" type="button"
        aria-label={title} aria-expanded={selected === index} aria-controls="core-details"
        aria-describedby={`core-engraving-${index}`}
        onPointerEnter={event => { if (isHoverPointer(event)) select(index, event.currentTarget); }} onPointerLeave={leave}
        onFocus={event => select(index, event.currentTarget)} onBlur={blur} onClick={event => select(index, event.currentTarget)}>
        <span className="core-sun-face" aria-hidden="true" />
        <span className="core-sun-name"><span className="core-mist-veil" aria-hidden="true" data-contour-visual /><span data-contour-visual>{title}</span></span>
      </button>)}
      {cores.map(([title, greek], index) => <span key={title} id={`core-engraving-${index}`} className="core-sun-engraving" data-contour-visual>{greek}</span>)}
    </div>
    <CoreSatellites theme={theme} isActive={isActive} selected={selected} onSelect={select} onLeave={leave} onBlur={blur} />
    <section ref={detailRef} className="core-detail core-ink-wash" id="core-details" aria-live="polite" aria-atomic="true"
      aria-labelledby={selected === null ? undefined : moon ? `core-moon-${moonIndex}` : `core-sun-${selected}`}>
      {selected !== null && <>
        <span className="core-mist-veil" aria-hidden="true" data-contour-visual />
        <p className="core-detail-copy" data-contour-visual>{moon ? moon[2] : cores[selected][2]}</p>
      </>}
    </section>
    <footer><button className="contour-link" aria-label="Portfolio Projects" title="Portfolio Projects" onClick={onContinue}><span>Portfolio Projects</span> <ArrowRight aria-hidden="true" /></button></footer>
  </div>;
}

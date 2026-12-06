import { useEffect, useRef, useState } from 'react';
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
  ['Gratitude', 'Eucharistia'],
  ['Knowledge', 'Gnosis and Sophia'],
  ['Kindness', 'Philanthropia'],
  ['Hope', 'Elpis'],
  ['Love', 'Agape'],
];

function CoreSatellites({ theme, isActive }) {
  return <div className="core-orbit">
    <ul className="core-satellites" aria-label="The other five foundations">
      {satellites.map(([name, greek]) =>
        <li className="core-satellite" key={name} data-love={name === 'Love'}>
          <button type="button" className="core-moon-button" aria-label={`${name}, ${greek}`} aria-pressed="false">
            <span className="core-orbiting-moon" aria-hidden="true" data-live-contour-art data-live-contour-follow>
              {isActive && APPEARANCE_IDS.map(appearance =>
                <span key={appearance} className="case-miniature-skin" data-live-contour-appearance={appearance}
                  data-current={appearance === theme}>
                  <img src={`${import.meta.env.BASE_URL}${caseStudyMoonAsset(appearance)}`} alt="" width="108" height="108" draggable="false" />
                </span>)}
            </span>
            <span className="core-moon-caption" data-contour-visual><strong>{name}</strong><small>{greek}</small></span>
          </button>
        </li>)}
    </ul>
  </div>;
}

export function ContourCores({ isActive, theme, onContinue }) {
  const ref = useRef(null);
  const detailRef = useRef(null);
  const [selected, setSelected] = useState(null);
  const desired = useRef(null);
  const latest = useRef({ selected, isActive });
  latest.current = { selected, isActive };
  useCoresCompositionLayout(ref, isActive);
  useEffect(() => {
    if (!isActive) { desired.current = null; setSelected(null); }
  }, [isActive]);
  const select = index => {
    desired.current = index;
    changeTextContent(() => setSelected(desired.current), detailRef.current, {
      key: 'cores-detail',
      shouldUpdate: () => latest.current.isActive && latest.current.selected !== desired.current,
    });
  };
  useEffect(() => {
    if (!isActive) return undefined;
    const dismiss = event => {
      if (event.key !== 'Escape' || event.defaultPrevented || desired.current === null) return;
      desired.current = null;
      changeTextContent(() => setSelected(desired.current), detailRef.current, {
        key: 'cores-detail',
        shouldUpdate: () => latest.current.isActive && latest.current.selected !== desired.current,
      });
    };
    window.addEventListener('keydown', dismiss);
    return () => window.removeEventListener('keydown', dismiss);
  }, [isActive]);
  return <div ref={ref} data-lenis-prevent className={`contour-content contour-cores ${isActive ? 'is-present' : ''}`}>
    <header className="cores-chapter-heading">
      <h2>Cores</h2>
      <p className="cores-chapter-subtitle">T.A. Barron in his books under <em>The Merlin Saga</em>, illustrates the essence of eight words that, in his vision and mine, are the foundations of a magical life. Out of the eight, while one holds the greatest weight in the truth of time, three hold dearest to me.</p>
    </header>
    <div className="core-suns" role="group" aria-label="Three foundations">
      {cores.map(([title], index) => <button key={title} id={`core-sun-${index}`} className="core-sun" type="button"
        aria-label={title} aria-expanded={selected === index} aria-controls="core-details"
        aria-describedby={`core-engraving-${index}`}
        onPointerEnter={event => { if (event.pointerType === 'mouse' || event.pointerType === 'pen') select(index); }}
        onFocus={() => select(index)} onClick={() => select(index)}>
        <span className="core-sun-name">{title}</span>
      </button>)}
      {cores.map(([title, greek], index) => <span key={title} id={`core-engraving-${index}`} className="core-sun-engraving" data-contour-visual>{greek}</span>)}
    </div>
    <CoreSatellites theme={theme} isActive={isActive} />
    <section ref={detailRef} className="core-detail" id="core-details" aria-live="polite" aria-atomic="true"
      aria-labelledby={selected === null ? undefined : `core-sun-${selected}`}>
      {selected !== null && <>
        <p className="core-detail-copy">{cores[selected][2]}</p>
      </>}
    </section>
    <footer><button className="contour-link" aria-label="Portfolio Projects" title="Portfolio Projects" onClick={onContinue}><span>Portfolio Projects</span> <ArrowRight aria-hidden="true" /></button></footer>
  </div>;
}

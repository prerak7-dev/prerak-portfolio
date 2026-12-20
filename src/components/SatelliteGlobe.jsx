import { useLayoutEffect, useRef } from 'react';
import { APPEARANCE_IDS } from '../data/themeAppearance.js';
import { caseStudyMoonAsset } from '../data/caseStudyArt.js';
import { coresGlobeAtlas } from '../data/coresGlobeArt.js';
import { isSolarGlobe } from '../data/satelliteGlobeArt.js';
import { SATELLITE_TILE_SIZE, trackSatelliteGlobe } from '../utils/satelliteGlobeRenderer.js';

export function SatelliteGlobe({ appearance, className, group, index, active }) {
  const ref = useRef(null);
  const fallback = isSolarGlobe(group) ? coresGlobeAtlas : caseStudyMoonAsset;
  const size = group === 'navigation' ? 64 : SATELLITE_TILE_SIZE;
  useLayoutEffect(() => {
    if (active) return trackSatelliteGlobe(ref.current, group, index);
    return undefined;
  }, [active, group, index]);
  return <span ref={ref} className={className} aria-hidden="true" data-live-contour-art data-live-contour-follow>
    {active && APPEARANCE_IDS.map(theme => (
      <span key={theme} className="satellite-globe-skin" data-live-contour-appearance={theme} data-current={theme === appearance}>
        <canvas width={size} height={size} />
        <img src={`${import.meta.env.BASE_URL}${fallback(theme)}`} alt="" width="108" height="108" draggable="false" />
      </span>
    ))}
  </span>;
}

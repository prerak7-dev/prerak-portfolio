import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BookOpen, Flower2, Leaf, Maximize2, MoonStar, Music2, Palette, Snowflake, Trophy, X } from 'lucide-react';
import { hobbies } from '../data/hobbies.js';
import { getSeason } from '../data/themeAppearance.js';
import { PassageArrow } from './PassageCarousel.jsx';

const icons = { Sports: Trophy, Art: Palette, Music: Music2, Literature: BookOpen };
const seals = { default: MoonStar, spring: Flower2, fall: Leaf, winter: Snowflake };

export function HobbiesChapter({ active, title, theme }) {
  const [section, setSection] = useState(0);
  const [positions, setPositions] = useState(() => hobbies.map(() => 0));
  const fan = useRef(null);
  const viewer = useRef(null);
  const touch = useRef(null);
  const { name, prints } = hobbies[section];
  const current = positions[section];
  const print = prints[current];
  const Seal = seals[getSeason(theme)];
  const step = direction => setPositions(previous => {
    const next = [...previous];
    next[section] = (previous[section] + direction + prints.length) % prints.length;
    return next;
  });

  useEffect(() => {
    if (!active) {
      viewer.current?.close();
      return;
    }
    // Consume wheel input only on the prints, not in the surrounding scene.
    const node = fan.current;
    let last = -Infinity, direction = 0;
    const wheel = event => {
      if (event.ctrlKey) return;
      const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
      if (!delta) return;
      event.preventDefault();
      const now = performance.now();
      if (now - last > 160 || direction !== Math.sign(delta)) step(Math.sign(delta));
      direction = Math.sign(delta);
      last = now;
    };
    node.addEventListener('wheel', wheel, { passive: false });
    return () => node.removeEventListener('wheel', wheel);
  }, [active, section]);

  const keyDown = event => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      event.stopPropagation();
      step(event.key === 'ArrowRight' ? 1 : -1);
    }
  };
  const swipe = {
    onTouchStart(event) { touch.current = event.touches.length === 1 ? event.touches[0] : null; },
    onTouchCancel() { touch.current = null; },
    onTouchEnd(event) {
      const from = touch.current;
      touch.current = null;
      if (!from) return;
      const to = event.changedTouches[0];
      const dx = from.clientX - to.clientX, dy = from.clientY - to.clientY;
      const distance = Math.abs(dx) > Math.abs(dy) ? dx : dy;
      if (Math.abs(distance) > 35) step(Math.sign(distance));
    },
  };

  return <div className="hobbies-chapter">
    <header className="hobby-heading">
      <h2 className="archive-chapter-title">{title}</h2>
      <div className="hobby-sections" role="group" aria-label="Hobby collections" data-contour-visual>
        {hobbies.map((collection, i) => {
          const Icon = icons[collection.name];
          return <button type="button" key={collection.name} data-harmony={collection.harmony} aria-pressed={section === i} onClick={() => setSection(i)}>
            <Icon aria-hidden="true" />{collection.name}
          </button>;
        })}
      </div>
    </header>
    <section className="hobby-gallery" aria-label={name} aria-roledescription="carousel" onKeyDown={keyDown}>
      <div className="hobby-fan" ref={fan} data-lenis-prevent data-contour-visual data-contour-freeze-pose data-contour-overhang="36" {...swipe}>
        <div className="hobby-aperture">
          {hobbies.map((collection, group) => (
            <div key={collection.name} className="hobby-stack" data-bank={Math.sign(group - section)}
              aria-hidden={group !== section} inert={group !== section ? '' : undefined}>
              {collection.prints.map((item, index) => {
                const side = (index - positions[group] + 4) % 3 - 1;
                return <button type="button" key={item.id} data-harmony={collection.harmony} className="hobby-print" data-side={side}
                  aria-label={side ? `Show ${item.caption}` : `Enlarge: ${item.caption}`}
                  title={side ? item.caption : 'Enlarge artwork'}
                  onClick={() => side ? step(side) : viewer.current.showModal()}>
                  <span className="hobby-image">
                    {active && <img src={item.src} alt={item.alt} draggable="false" />}
                    <Maximize2 aria-hidden="true" />
                  </span>
                  <span className="hobby-caption">{item.caption}<Seal aria-hidden="true" /></span>
                </button>;
              })}
            </div>
          ))}
        </div>
      </div>
      <div className="chronicle-carousel hobby-controls" data-lenis-prevent>
        <PassageArrow direction={-1} step={step} noun="print" />
        <div className="chronicle-dots" role="group" aria-label="Choose print">
          {prints.map((item, i) => <button type="button" key={i} aria-label={`${name} ${i + 1} of ${prints.length}`}
            aria-current={i === current ? 'step' : undefined} onClick={() => step(i - current)}>
            <span className="chronicle-dot" data-contour-visual aria-hidden="true" />
          </button>)}
        </div>
        <PassageArrow direction={1} step={step} noun="print" />
      </div>
    </section>
    {active && createPortal(
      <dialog className="chronicle-viewer hobby-viewer" ref={viewer} aria-label={name} data-lenis-prevent
        onKeyDown={keyDown} onClick={event => { if (event.target === event.currentTarget) viewer.current.close(); }}>
        <figure {...swipe}>
          <img src={print.src} alt={print.alt} />
          <figcaption aria-live="polite">{print.caption}</figcaption>
        </figure>
        <button type="button" onClick={() => viewer.current.close()} aria-label="Close artwork" title="Close artwork"><X /></button>
      </dialog>, document.body)}
  </div>;
}

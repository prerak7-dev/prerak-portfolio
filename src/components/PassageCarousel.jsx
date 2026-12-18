import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, Maximize2, X } from 'lucide-react';

function PassagePhoto({ photo, title }) {
  const viewer = useRef(null);
  const label = `View photo: ${title}`;
  return <>
    <button type="button" className="chronicle-photo" aria-label={label} title={label}
      aria-haspopup="dialog" data-contour-visual onClick={() => viewer.current.showModal()}>
      <img src={photo.src} alt="" />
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

export function PassageArrow({ direction, disabled = false, step, noun = 'passage' }) {
  const Icon = direction < 0 ? ChevronLeft : ChevronRight;
  const label = `${direction < 0 ? 'Previous' : 'Next'} ${noun}`;
  return <button type="button" className="chronicle-arrow" aria-label={label} title={label}
    aria-disabled={disabled} onClick={() => step(direction)}>
    <span className="chronicle-lens" data-contour-visual="glass" aria-hidden="true">
      <Icon />
    </span>
  </button>;
}

export function PassageCarousel({ title, passages }) {
  const [page, setPage] = useState(0);
  const [section, setSection] = useState(title);
  // Reset before paint without remounting the carousel or its controls.
  if (section !== title) {
    setSection(title);
    setPage(0);
  }
  const viewport = useRef(null);
  const previous = useRef(page);
  const camera = useRef(null);
  useLayoutEffect(() => () => camera.current?.cancel(), []);
  useLayoutEffect(() => {
    if (previous.current === page) return;
    previous.current = page;
    const node = viewport.current;
    const face = node.querySelector('[data-position="0"]');
    const turn = face.getAnimations().find(animation => animation.transitionProperty === 'transform');
    // Read the current distance before cancelling an interrupted turn.
    const view = getComputedStyle(node);
    const scale = parseFloat(view.scale) || 1;
    camera.current?.cancel();
    if (!turn) return; // Reduced motion, or a switch before the first paint.
    // Pull back as the diagonal comes forward. Both faces share this camera.
    camera.current = node.animate(
      { scale: [scale, Math.min(scale, .83), .76, .83, 1] },
      { duration: turn.effect.getTiming().duration, easing: view.getPropertyValue('--turn-easing') },
    );
  }, [page]);
  const touch = useRef(null);
  const lastWheel = useRef(-Infinity);
  const last = passages.length - 1;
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
    aria-label={title} data-lenis-prevent tabIndex={0} onKeyDown={keyDown} onWheel={wheel}
    onTouchStart={event => { touch.current = event.touches.length === 1 ? event.touches[0] : null; }}
    onTouchEnd={swipe} onTouchCancel={() => { touch.current = null; }}>
    <PassageArrow direction={-1} disabled={page === 0} step={step} />
    <div ref={viewport} className="chronicle-window" aria-live="polite">
      {passages.map(([title, body, photo], index) => (
        <section key={title} className="chronicle-passage" role="group" aria-roledescription="slide"
          aria-label={title} data-position={Math.sign(index - page)} aria-hidden={index !== page}
          inert={index !== page ? '' : undefined}>
          <span className="chronicle-glass" data-contour-visual="glass" aria-hidden="true" />
          <div className="chronicle-copy">
            <h4>{title}</h4>
            {Array.isArray(body) ? body.map(line => <p key={line}>{line}</p>) : <p>{body}</p>}
          </div>
          {photo && <PassagePhoto photo={photo} title={title} />}
        </section>
      ))}
    </div>
    <PassageArrow direction={1} disabled={page === last} step={step} />
    <div className="chronicle-dots" role="group" aria-label="Choose passage">
      {passages.map(([title], index) => <button key={title} type="button" title={title}
        aria-label={title} aria-current={page === index ? 'step' : undefined} onClick={() => setPage(index)}>
        <span className="chronicle-dot" data-contour-visual aria-hidden="true" />
      </button>)}
    </div>
  </div>;
}

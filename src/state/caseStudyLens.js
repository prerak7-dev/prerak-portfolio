const OPEN_TIME = 1460;
const CLOSE_TIME = 1320;

export function createCaseStudyLens() {
  let from = 0, target = 0, at = 0, duration = 0, takeoffVelocity = 0;
  let surface = null;
  const listeners = new Set();
  const flight = now => {
    if (!duration || now >= at + duration) return { value: target, velocity: 0 };
    const t = Math.max(0, Math.min(1, (now - at) / duration));
    const ease = t * t * t * (t * (t * 6 - 15) + 10);
    // A retarget keeps the current velocity and then softly brakes. Without
    // this term, reversing mid-flight would start again from zero speed.
    const carry = (1 - t) ** 6;
    const position = from + (target - from) * ease + takeoffVelocity * duration * t * carry * (1 - t);
    const velocity = (target - from) * 30 * t * t * (1 - t) ** 2 / duration
      + takeoffVelocity * carry * (1 - 8 * t);
    return { value: Math.max(0, Math.min(1, position)), velocity: position > 0 && position < 1 ? velocity : 0 };
  };
  return {
    sample: now => flight(now).value,
    isMoving: now => duration > 0 && now < at + duration,
    getSurface: () => surface,
    setSurface(next) { surface = next; },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    aim(open, now, reduced = false) {
      const next = Number(open);
      if (next === target && !reduced) return;
      const { value, velocity } = flight(now);
      from = value;
      takeoffVelocity = velocity;
      target = next;
      at = now;
      duration = reduced ? 0 : (open ? OPEN_TIME : CLOSE_TIME) * (.43 + .57 * Math.abs(from - target));
      listeners.forEach(listener => listener());
    },
  };
}

export const caseStudyLens = createCaseStudyLens();

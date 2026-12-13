export const TEXT_ENTRY_MS = 1450;
export const TEXT_CONTENT_ENTRY_MS = 960;
export const HOME_IDENTITY_ENTRY_MS = 1300;
export const HOME_IDENTITY_LEAD_MS = 320;

const progress = (elapsed, start, duration) => Math.max(0, Math.min(1, (elapsed - start) / duration));

export function homeTextChoreography(elapsed, initial = false) {
  const roleStart = initial ? HOME_IDENTITY_LEAD_MS : 0;
  const mottoStart = roleStart + TEXT_ENTRY_MS + 120;
  const duration = mottoStart + TEXT_ENTRY_MS;
  return {
    duration,
    eclipse: progress(elapsed, Math.max(0, roleStart - 330), TEXT_ENTRY_MS * 1.46),
    identity: initial ? progress(elapsed, 0, HOME_IDENTITY_ENTRY_MS) : 1,
    role: progress(elapsed, roleStart, TEXT_ENTRY_MS),
    motto: progress(elapsed, mottoStart, TEXT_ENTRY_MS),
    stage: elapsed >= duration ? 'complete' : elapsed >= mottoStart ? 'motto'
      : elapsed >= roleStart ? 'role' : 'identity',
  };
}

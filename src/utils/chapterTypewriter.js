// Reveal the laid-out glyphs. Replacing text on every keystroke would change
// wrapping and invalidate the contour snapshots, contrast and parallax anchors.
export const CHAPTER_LEAD_MS = 630;
export const LORE_DURATION_MS = 2450;

function typeLine(node, delay, duration) {
  if (!node?.offsetWidth || !node.animate) return null;
  const box = node.getBoundingClientRect();
  const range = document.createRange();
  const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
  const glyphs = [];
  for (let word = walker.nextNode(); word; word = walker.nextNode()) {
    for (let i = 0; i < word.length; i++) {
      if (/\s/.test(word.data[i])) continue;
      range.setStart(word, i);
      range.setEnd(word, i + 1);
      const rect = range.getBoundingClientRect();
      if (!rect.width) continue;
      glyphs.push({
        x: (rect.right - box.left) / box.width * 100,
        y: ((rect.top + rect.bottom) / 2 - box.top) / box.height * 100,
        height: rect.height / box.height * 100,
      });
    }
  }
  if (!glyphs.length) return null;
  const frames = [{ clipPath: 'inset(0 100% 0 0)' }];
  let above = -35;
  let end = 0;
  for (let i = 0; i < glyphs.length; i++) {
    const g = glyphs[i];
    if (i === end) {
      while (end < glyphs.length && Math.abs(glyphs[end].y - g.y) < .55 * g.height) end++;
    }
    const bottom = end === glyphs.length ? 135 : (g.y + glyphs[end].y) / 2;
    const edge = i === end - 1 ? 135 : g.x;
    frames.push({ clipPath: `polygon(-35% -35%,135% -35%,135% ${above}%,${edge}% ${above}%,${edge}% ${bottom}%,-35% ${bottom}%)` });
    if (i === end - 1) above = bottom;
  }
  const animation = node.animate(frames.map(frame => ({ ...frame, easing: 'steps(1,end)' })),
    { duration, delay, fill: 'backwards' });
  animation.id = 'chapter-typewriter';
  return animation;
}

function loreLines(panel) {
  return [
    typeLine(panel?.querySelector('.lore-heading'), 0, 440),
    typeLine(panel?.querySelector('p'), 400, LORE_DURATION_MS - 400),
  ].filter(Boolean);
}

export function typeLore(panel) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const lines = loreLines(panel);
  return () => lines.forEach(line => line.cancel());
}

export function typeChapter(root, start) {
  const title = root.querySelector('.archive-scene[aria-hidden="false"] .archive-chapter-title');
  const lines = [...loreLines(root.querySelector('.lore-parchment')),
    typeLine(title, 0, Math.min(950, 250 + 36 * (title?.textContent.length ?? 0)))].filter(Boolean);
  for (const line of lines) line.startTime = start;
  return lines;
}

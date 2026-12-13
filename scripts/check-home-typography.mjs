import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(process.env.PLAYWRIGHT_PACKAGE || 'C:/Users/prera/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/package.json');
const { chromium } = require('playwright');
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const url = process.env.PREVIEW_URL || 'http://127.0.0.1:4189/prerak-portfolio/';

try {
  const failures = [];
  for (const [width, height] of [[1440, 900], [1366, 768], [390, 844], [320, 568], [844, 390], [568, 320]]) {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce', hasTouch: width < 1000 });
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.locator('.archive-viewport.chapter-settled[data-chapter="intro"][data-chapter-copy-phase="idle"]').waitFor({ timeout: 60000 });
    const state = await page.evaluate(async () => {
      await document.fonts.ready;
      const hero = document.querySelector('.ecliptic-typography');
      const motto = document.querySelector('.intro-manifesto');
      const ink = motto.querySelector('.scenic-text');
      const boxes = node => {
        const range = document.createRange();
        range.selectNodeContents(node);
        return Array.from(range.getClientRects()).filter(rect => rect.width > .5 && rect.height > .5);
      };
      const intersects = (a, b) => a.right - 2 > b.left && a.left + 2 < b.right && a.bottom - 2 > b.top && a.top + 2 < b.bottom;
      const note = boxes(ink);
      const headline = [...boxes(hero.querySelector('h1')), ...boxes(hero.querySelector('p'))];
      const rect = motto.getBoundingClientRect();
      const target = parseFloat(getComputedStyle(motto).getPropertyValue('--home-thought-top'));
      return {
        title: hero.querySelector('h1').textContent.replace(/\s+/g, ' ').trim(),
        credit: hero.querySelector('p').textContent.trim(),
        nameRemoved: hero.children.length === 2,
        motto: ink.textContent.trim(), noteLines: note.length,
        headerName: Boolean(document.querySelector('.archive-identity strong')?.textContent),
        fonts: [...document.fonts].filter(face => face.status === 'loaded').map(face => face.family),
        ecliptic: ['Syne', 'Manrope', 'Manrope'].every((family, i) =>
          getComputedStyle(document.querySelector(['.ecliptic-word', '.ecliptic-lead', '.ecliptic-credit'][i])).fontFamily.includes(family)),
        mottoCase: getComputedStyle(ink).textTransform,
        fits: [...note, ...headline].every(box => box.left >= 0 && box.right <= innerWidth),
        headHeight: Math.abs(rect.top + rect.height / 2 - target) < 2,
        clashes: headline.flatMap(box => note.filter(line => intersects(box, line)).map(line => [box.toJSON(), line.toJSON()])),
      };
    });
    if (width === 1440 || width === 390) await page.screenshot({ path: `tmp/home-type-concepts/current-${width}.png` });
    assert.equal(state.title, 'Full Stack Developer');
    assert.equal(state.credit, 'Wonderer, Story Teller');
    assert.equal(state.motto, 'Imagine. Achieve. Inspire.');
    assert.equal(state.mottoCase, 'none');
    assert(state.ecliptic && ['Syne', 'Manrope'].every(family => state.fonts.includes(family)), JSON.stringify(state));
    if (state.noteLines === 1 && state.nameRemoved && state.headerName && state.fits && state.headHeight && !state.clashes.length) {
      console.log(`${width}x${height}: header identity, lead copy, single-line traveller motto passed`);
    } else failures.push(`${width}x${height}: ${JSON.stringify(state)}`);
    await page.close();
  }
  assert(!failures.length, failures.join('\n'));
} finally {
  await browser.close();
}

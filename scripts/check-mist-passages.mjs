import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';

const require = createRequire(process.env.PLAYWRIGHT_PACKAGE || 'C:/Users/prera/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/package.json');
const { chromium } = require('playwright');
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const output = 'tmp/mist-passages';
await mkdir(output, { recursive: true });

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error' && /shader|WebGLProgram/i.test(message.text())) errors.push(message.text());
  });
  await page.addInitScript(() => {
    localStorage.setItem('aegis-theme', 'default');
    window.mistAudit = { boot: false, copy: {} };
    new MutationObserver(() => {
      const root = document.querySelector('.archive-viewport');
      if (document.querySelector('.boot-contour-dissolve[data-dissolve-material="mist-bank"]')) window.mistAudit.boot = true;
      const phase = root?.dataset.chapterCopyPhase;
      if (phase !== 'entering' && phase !== 'exiting') return;
      for (const [chapter, selector] of [['cores', '.core-moon-assembly'], ['projects', '.case-miniature']]) {
        const masks = [...root.querySelectorAll(`${selector}[data-chapter-text-mask]`)];
        const direction = phase === 'entering' ? 'incoming' : 'outgoing';
        if (masks.length && masks.every(node => {
          const id = node.style.maskImage.match(/#([^"')]+)/)?.[1];
          return id && document.getElementById(id)?.querySelector('rect')?.getAttribute('filter')?.includes(`-${direction}-filter`);
        })) {
          const key = `${chapter}:${phase}`;
          window.mistAudit.copy[key] = Math.max(window.mistAudit.copy[key] ?? 0, masks.length);
        }
      }
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-dissolve-material', 'data-chapter-text-mask', 'data-chapter-copy-phase'] });
  });
  await page.goto(process.env.PREVIEW_URL || 'http://127.0.0.1:4187/prerak-portfolio/', { waitUntil: 'domcontentloaded' });
  const settled = chapter => page.waitForFunction(chapter => {
    const root = document.querySelector('.archive-viewport');
    return !document.querySelector('#boot-loader') && root?.dataset.chapter === chapter && root.dataset.chapterCopyPhase === 'idle'
      && root.classList.contains('chapter-settled') && !root.dataset.textContentPhase && !root.dataset.textDissolving;
  }, chapter, { timeout: 60000 });
  await settled('intro');
  assert.equal(await page.evaluate(() => window.mistAudit.boot), true, 'Loader did not render the mist-bank shader');
  const visit = async (label, chapter) => {
    await page.getByRole('tab', { name: label, exact: true }).click();
    await settled(chapter);
  };
  await visit('Cores', 'cores');
  const labels = await page.locator('.core-moon-caption').evaluateAll(nodes => nodes.map(node => [...node.querySelectorAll('textPath')]
    .map(path => ({ text: path.textContent, length: path.getComputedTextLength(), width: path.getBBox().width }))));
  assert.equal(labels.length, 5);
  assert(labels.every(pair => pair.length === 2 && pair.every(path => path.length > 10 && path.width > 10)), 'A curved caption did not render');
  await page.getByRole('button', { name: 'Love, Agape' }).hover();
  await page.locator('.core-detail-copy').filter({ hasText: 'Care for others' }).waitFor();
  await settled('cores');
  await page.mouse.move(3, 3);
  await page.screenshot({ path: `${output}/atlas-dark.png` });

  for (const change of ['appearance', 'season']) {
    const toggle = change === 'appearance' ? page.getByRole('switch', { name: 'Light appearance' }) : page.getByRole('button', { name: 'Winter', exact: true });
    await toggle.click();
    await page.waitForFunction(() => {
      const canvas = document.querySelector('.cinematic-environment canvas[data-dissolve-material="mist-bank"]');
      return Number(canvas?.dataset.dissolveProgress) > .37
        && !document.querySelector('.core-reading-layer .core-mist-veil')
        && document.querySelector('.text-contour-ghosts .core-mist-veil')
        && document.querySelector('.core-sun-name .core-mist-veil')?.style.maskImage.includes('text-contour-')
        && document.querySelector('.archive-viewport')?.dataset.mistThemeReady;
    });
    await page.screenshot({ path: `${output}/${change}-mist.png` });
    await settled('cores');
  }
  await page.setViewportSize({ width: 1200, height: 600 });
  await page.mouse.move(3, 3);
  await page.waitForFunction(() => parseFloat(document.querySelector('.core-atlas').style.getPropertyValue('--atlas-depth-y')) < -10);
  const clearance = await page.evaluate(() => {
    const heading = document.querySelector('.cores-chapter-heading').getBoundingClientRect();
    const kindness = document.querySelector('#core-moon-2 .core-moon-caption').getBoundingClientRect();
    return kindness.top - heading.bottom;
  });
  assert(clearance > 0, `The Kindness caption enters the heading under parallax: ${clearance}px`);
  await page.screenshot({ path: `${output}/compact-desktop.png` });
  await page.setViewportSize({ width: 1440, height: 900 });
  await visit('Portfolio Projects', 'projects');
  await visit('Cores', 'cores');
  const copy = await page.evaluate(() => window.mistAudit.copy);
  assert.deepEqual(copy, { 'cores:entering': 5, 'cores:exiting': 5, 'projects:entering': 3, 'projects:exiting': 3 });
  assert.deepEqual(errors, []);
  console.log('PASS: boot and theme mist banks, masked sun labels, bare Cores text, and entry/exit masks for all eight satellites.');
} finally {
  await browser.close();
}

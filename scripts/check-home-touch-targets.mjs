import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(process.env.PLAYWRIGHT_PACKAGE || 'C:/Users/prera/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/package.json');
const { chromium, devices } = require('playwright');
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const url = process.env.PREVIEW_URL || 'http://127.0.0.1:4189/prerak-portfolio/';
try {
  for (const [label, options] of [
    ['desktop', { viewport: { width: 1440, height: 900 } }],
    ['portrait', devices['Pixel 7']],
    ['landscape', { ...devices['Pixel 7'], viewport: { width: 844, height: 390 } }],
  ]) {
    const page = await browser.newPage(options);
    await page.addInitScript(() => localStorage.setItem('aegis-theme', 'default-light'));
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.locator('.archive-viewport.chapter-settled[data-chapter="intro"][data-home-intro-stage="complete"][data-chapter-copy-phase="idle"]').waitFor({ timeout: 60000 });
    const points = await page.evaluate(() => {
      const hit = (selector, across, down) => {
        const node = document.querySelector(selector);
        const rect = node.getBoundingClientRect();
        const x = rect.left + rect.width * across, y = rect.top + rect.height * down;
        return { x, y, reachable: document.elementFromPoint(x, y)?.closest(selector) === node };
      };
      return { water: hit('.scenic-discovery', .46, .15), seal: hit('.gate-seal-control', .5, .5) };
    });
    assert(points.water.reachable && points.seal.reachable, `${label}: ${JSON.stringify(points)}`);
    if (!options.hasTouch) {
      await page.mouse.move(points.water.x, points.water.y);
      await page.mouse.down();
      await page.mouse.move(points.water.x + 24, points.water.y);
      await page.mouse.up();
      assert.equal(await page.locator('.scenic-discoveries').getAttribute('data-discoveries'), null, 'A drag should not ripple');
    }
    const tap = options.hasTouch ? ({ x, y }) => page.touchscreen.tap(x, y) : ({ x, y }) => page.mouse.click(x, y);
    await tap(points.water);
    assert.equal(await page.locator('.scenic-discoveries').getAttribute('data-discoveries'), '1');
    await tap(points.seal);
    if (!options.hasTouch) await page.mouse.move(7, 7);
    await page.waitForFunction(() => document.querySelector('.gate-seal-entry').dataset.sealPhase === 'turning');
    await page.locator('.archive-viewport.chapter-settled[data-chapter="cores"][data-chapter-copy-phase="idle"]').waitFor({ timeout: 30000 });
    console.log(`${label}: a real tap stirred the upper basin; a real seal activation advanced to Cores`);
    await page.close();
  }
} finally { await browser.close(); }

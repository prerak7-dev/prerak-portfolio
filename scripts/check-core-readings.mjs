import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { coreReadings } from '../src/data/coreReadings.js';

const require = createRequire(process.env.PLAYWRIGHT_PACKAGE || 'C:/Users/prera/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/package.json');
const { chromium } = require('playwright');
const sharp = require('sharp');
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const url = process.env.PREVIEW_URL || 'http://127.0.0.1:4189/prerak-portfolio/';
const output = 'tmp/core-readings';
const errors = [];
const landscape = [568, 320, 'fall-light'];
const viewports = process.argv.includes('--landscape-only') ? [landscape] : [[1440, 900, 'default'], [390, 844, 'winter-light'], landscape];
await mkdir(output, { recursive: true });

async function checkMist(page, width, height) {
  const veil = page.locator('#core-details .core-mist-veil');
  const { x, y, width: veilWidth, height: veilHeight } = await veil.boundingBox();
  const left = Math.ceil(Math.max(0, x));
  const top = Math.ceil(y);
  const clip = { x: left, y: top, width: Math.floor(Math.min(width, x + veilWidth)) - left,
    height: Math.floor(Math.min(height, y + veilHeight)) - top };
  const shot = async () => sharp(await page.screenshot({ clip, scale: 'css' })).removeAlpha().raw().toBuffer();
  const mist = await shot();
  await veil.evaluate(node => { node.style.visibility = 'hidden'; });
  const bare = await shot();
  await veil.evaluate(node => { node.style.visibility = ''; });
  const rowSize = clip.width * 3;
  let edge = 0, body = 0;
  for (let i = 0; i < mist.length; i++) {
    const delta = Math.abs(mist[i] - bare[i]);
    if (i < rowSize) edge = Math.max(edge, delta);
    else body = Math.max(body, delta);
  }
  assert(edge <= 2 && body >= 8, `${width}: mist should support the copy without a rectangular edge (${edge}/${body})`);
}

try {
  for (const [width, height, theme] of viewports) {
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: width < 1000, reducedMotion: 'reduce' });
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(appearance => localStorage.setItem('aegis-theme', appearance), theme);
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.getByRole('tab', { name: 'Cores', exact: true }).click({ timeout: 60000 });
    await page.locator('.archive-viewport.chapter-settled[data-chapter="cores"][data-chapter-copy-phase="idle"]').waitFor();
    const panel = page.locator('#core-details');
    for (const [i, reading] of coreReadings.entries()) {
      const name = i < 3 ? reading.name : `${reading.name}, ${reading.greek}`;
      await page.getByRole('button', { name, exact: true }).click();
      await panel.getByRole('heading', { name: reading.name, exact: true }).waitFor();
      assert.equal(await panel.locator('.core-detail-copy').textContent(), reading.description);
      assert.equal(await panel.locator('.core-detail-greek').textContent(), reading.greek);
      assert.equal(await panel.locator('cite').textContent(), reading.book);
      assert((await panel.locator('blockquote').textContent()).includes(reading.quote));
      const box = await panel.boundingBox();
      assert(box.x >= 0 && box.y >= 0 && box.x + box.width <= width && box.y + box.height <= height,
        `${reading.name} should be fully readable at ${width}x${height}`);
    }
    await checkMist(page, width, height);
    const intro = page.locator('.cores-chapter-heading');
    assert.equal(await intro.isVisible(), !(width > height && height <= 610));
    await page.screenshot({ path: `${output}/${width}-${theme}.png` });
    await page.keyboard.press('Escape');
    await panel.locator('h3').waitFor({ state: 'detached' });
    await intro.waitFor({ state: 'visible' });
    if (width === 568) {
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await page.getByRole('button', { name: 'Belief', exact: true }).click();
      await page.waitForFunction(() => document.querySelector('.core-reading-layer')?.style.maskImage.startsWith('url('));
      await panel.getByRole('heading', { name: 'Belief', exact: true }).waitFor();
      assert.equal(await intro.isVisible(), false);
      await page.keyboard.press('Escape');
      await intro.waitFor({ state: 'visible' });
      await page.waitForFunction(() => !document.querySelector('.core-reading-layer')?.style.maskImage);
      console.log('Landscape intro and detail share one contour handoff');
    }
    await page.close();
    console.log(`${width}x${height} ${theme}: all eight readings and feathered mist passed`);
  }
  assert.deepEqual(errors, []);
} finally { await browser.close(); }

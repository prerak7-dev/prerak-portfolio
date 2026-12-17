import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';

const require = createRequire(process.env.PLAYWRIGHT_PACKAGE || 'C:/Users/prera/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/package.json');
const { chromium, devices } = require('playwright');
const browser = await chromium.launch({
  executablePath: process.platform === 'win32' ? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe' : undefined,
});
const output = 'tmp/satellite-globes';
await mkdir(output, { recursive: true });

const readPaint = canvases => canvases.evaluateAll(nodes => nodes.map(canvas => {
  const { width, height } = canvas;
  const data = canvas.getContext('2d').getImageData(0, 0, width, height).data;
  const pixel = (x, y) => Array.from(data.slice((y * width + x) * 4, (y * width + x) * 4 + 4));
  const surface = [];
  for (let y = 40; y < height - 40; y += 8) {
    for (let x = 40; x < width - 40; x += 8) surface.push(...pixel(x, y).slice(0, 3));
  }
  const rect = canvas.getBoundingClientRect();
  return { center: pixel(width >> 1, height >> 1), corner: pixel(0, 0), surface,
    width: rect.width, height: rect.height };
}));

try {
  for (const [name, options, theme] of [
    ['desktop', { viewport: { width: 1440, height: 900 } }, 'winter'],
    ['portrait', devices['Pixel 7'], 'spring-light'],
    ['landscape', { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true }, 'fall'],
  ]) {
    if (process.argv[2] && process.argv[2] !== name) continue;
    const page = await browser.newPage({ ...options, reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', event => {
      if (/THREE.*Shader Error/.test(event.text())) errors.push(event.text());
    });
    await page.addInitScript(theme => localStorage.setItem('aegis-theme', theme), theme);
    await page.goto(process.env.PREVIEW_URL || 'http://127.0.0.1:4187/prerak-portfolio/', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.querySelector('.chapter-rail')?.dataset.entryPhase === 'complete', null, { timeout: 60000 });

    for (const [chapter, selector, total] of [
      ['Cores', '.core-atlas-moon', 5],
      ['Portfolio Projects', '.case-miniature', 3],
    ]) {
      await page.getByRole('tab', { name: chapter, exact: true }).click();
      const current = `${selector} [data-current="true"] canvas`;
      await page.waitForFunction(({ current, total }) => {
        const nodes = [...document.querySelectorAll(current)];
        return nodes.length === total && nodes.every(node => node.hasAttribute('data-globe-painted'));
      }, { current, total }, { timeout: 25000 });
      await page.waitForFunction(() => document.querySelector('.archive-viewport.chapter-settled')?.dataset.chapterCopyPhase === 'idle');
      if (name === 'landscape' && chapter === 'Portfolio Projects') {
        const headingTop = await page.getByRole('heading', { name: chapter, exact: true }).evaluate(node => node.getBoundingClientRect().top);
        const identityBottom = await page.getByRole('button', { name: 'Return to introduction' }).evaluate(node => node.getBoundingClientRect().bottom);
        assert(headingTop >= identityBottom, 'The project dock clears the header in short landscape layouts.');
      }
      const canvases = page.locator(current);
      const still = await readPaint(canvases);
      assert.equal(still.length, total);
      for (const body of still) {
        assert.equal(body.center[3], 255, 'The center is opaque.');
        assert.equal(body.corner[3], 0, 'The brushwork outside the globe stays visible.');
        assert(body.width >= 23.5 && Math.abs(body.width - body.height) < 1,
          `${name} / ${chapter}: expected a round sphere, got ${body.width}x${body.height}.`);
        assert(Math.max(...body.surface) - Math.min(...body.surface) > 25, 'The rock has visible tonal relief.');
      }
      assert.deepEqual((await readPaint(canvases)).map(body => body.surface), still.map(body => body.surface),
        'Reduced motion keeps the surface still.');
      await page.screenshot({ path: `${output}/${name}-${total}.png` });

      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await page.waitForTimeout(850);
      const moving = await readPaint(canvases);
      for (let i = 0; i < total; i++) assert.notDeepEqual(moving[i].surface, still[i].surface, 'The painted surface must move on every globe.');

      if (name === 'desktop') {
        await page.getByRole('switch', { name: 'Light appearance' }).click();
        const crossing = `${selector} [data-live-contour-role] canvas[data-globe-painted]`;
        await page.waitForFunction(({ crossing, total }) => document.querySelectorAll(crossing).length === total * 2,
          { crossing, total }, { timeout: 15000 });
        const liveSkins = page.locator(crossing);
        const before = await readPaint(liveSkins);
        await page.waitForTimeout(170);
        const after = await readPaint(liveSkins);
        assert.equal(after.length, total * 2, 'Both appearances stay live throughout the contour.');
        for (let i = 0; i < after.length; i++) assert.notDeepEqual(after[i].surface, before[i].surface);
        await page.waitForFunction(selector => !document.querySelector(`${selector}[data-live-contour-active]`), selector);
      }

      if (chapter === 'Cores') {
        const core = page.getByRole('button', { name: /Gratitude/ });
        await core.click();
        await page.waitForFunction(() => document.querySelector('#core-moon-0')?.getAttribute('aria-expanded') === 'true');
      } else {
        await page.getByRole('button', { name: 'Aegis Telemetry Analytics Tool' }).click();
        await page.getByRole('heading', { name: 'Aegis Telemetry Analytics Tool' }).waitFor();
      }
      await page.emulateMedia({ reducedMotion: 'reduce' });
    }
    assert.deepEqual(errors, []);
    console.log(`${name}: eight globes render, turn, respect reduced motion, and remain interactive`);
    await page.close();
  }
} finally {
  await browser.close();
}

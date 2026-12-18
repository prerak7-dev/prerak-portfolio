import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';

const require = createRequire(process.env.PLAYWRIGHT_PACKAGE || 'C:/Users/prera/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/package.json');
const { chromium, devices } = require('playwright');
const browser = await chromium.launch({
  executablePath: process.platform === 'win32' ? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe' : undefined,
});
const output = 'tmp/case-study-orbit';
await mkdir(output, { recursive: true });
const selector = '.cinematic-environment > .cinematic-contour-dissolve';

try {
  for (const [name, options, appearance, reduce] of [
    ['desktop', { viewport: { width: 1440, height: 900 } }, 'default', false],
    ['portrait', devices['Pixel 7'], 'spring-light', false],
    ['landscape', { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true }, 'winter', true],
  ]) {
    if (process.argv[2] && process.argv[2] !== name) continue;
    const page = await browser.newPage({ ...options, reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', event => {
      if (/THREE.*Shader Error/.test(event.text())) errors.push(event.text());
    });
    await page.addInitScript(({ selector, theme }) => {
      localStorage.setItem('aegis-theme', theme);
      const getContext = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
        const gl = getContext.call(this, kind, ...args);
        if (!gl || !kind.startsWith('webgl') || !this.matches(selector) || gl.caseSpinProbe) return gl;
        gl.caseSpinProbe = true;
        const draw = gl.drawElements.bind(gl);
        gl.drawElements = (...params) => {
          draw(...params);
          if (!window.sampleCaseSpin) return;
          const program = gl.getParameter(gl.CURRENT_PROGRAM);
          const focus = gl.getUniformLocation(program, 'uOutgoingCaseFocus');
          if (!focus || gl.getUniform(program, focus) < .99) return;
          const time = gl.getUniformLocation(program, 'uActorTime');
          const oldTime = gl.getUniform(program, time);
          const read = () => {
            const texture = new Uint8Array(32 * 32 * 4);
            gl.readPixels(Math.floor(gl.drawingBufferWidth * .57), Math.floor(gl.drawingBufferHeight * .43),
              32, 32, gl.RGBA, gl.UNSIGNED_BYTE, texture);
            return texture;
          };
          const before = read();
          gl.uniform1f(time, oldTime + 7);
          gl.clear(gl.COLOR_BUFFER_BIT);
          draw(...params);
          const after = read();
          gl.uniform1f(time, oldTime);
          gl.clear(gl.COLOR_BUFFER_BIT);
          draw(...params);
          const differences = before.reduce((sum, value, index) => sum + Math.abs(value - after[index]), 0);
          window.sampleCaseSpin(differences / before.length);
          delete window.sampleCaseSpin;
        };
        return gl;
      };
    }, { selector, theme: appearance });
    await page.goto(process.env.PREVIEW_URL || 'http://127.0.0.1:4187/prerak-portfolio/', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.querySelector('.chapter-rail')?.dataset.entryPhase === 'complete', null, { timeout: 60000 });
    if (!reduce) await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.getByRole('tab', { name: 'Portfolio Projects', exact: true }).click();
    const dock = page.getByRole('navigation', { name: 'Portfolio projects' });
    const pipeline = dock.getByRole('button', { name: 'Aegis Animation Pipeline' });
    const plugin = dock.getByRole('button', { name: 'Aegis Motion Plugin' });
    const telemetry = dock.getByRole('button', { name: 'Aegis Telemetry Analytics Tool' });
    const face = page.locator('#case-engraving');
    await pipeline.waitFor();
    await page.waitForFunction(() => document.querySelector('.archive-viewport.chapter-settled')?.dataset.chapterCopyPhase === 'idle');
    assert.equal(await page.getByRole('heading', { name: 'Portfolio Projects', exact: true }).count(), 1);
    await page.waitForFunction(() => [...document.querySelectorAll('.case-miniature img')].every(img => img.complete && img.naturalWidth));
    assert.equal(await dock.getByRole('button').count(), 3);
    assert.equal(await face.getAttribute('aria-hidden'), 'true');
    const projectCenters = () => dock.getByRole('button').evaluateAll(buttons => buttons.map(button => {
      const box = button.getBoundingClientRect();
      return [box.left + box.width / 2, box.top + box.height / 2];
    }));
    const diagonal = await projectCenters();
    assert(diagonal.every(([x, y], index) => !index || x > diagonal[index - 1][0] + 15 && y > diagonal[index - 1][1] + 15),
      'Closed project moons should occupy a rising sequence of diagonal positions');
    await page.screenshot({ path: `${output}/${name}-dock.png` });
    if (!reduce) {
      const themeToggle = page.getByRole('switch', { name: 'Light appearance' });
      await themeToggle.click();
      await page.waitForFunction(() => document.querySelectorAll('.case-miniature[data-live-contour-active]').length === 3);
      const spin = await page.evaluate(async () => {
        const skins = [...document.querySelectorAll('.satellite-globe-skin[data-live-contour-role] canvas')];
        const read = () => skins.map(canvas => Array.from(canvas.getContext('2d').getImageData(64, 64, 32, 32).data));
        const start = read();
        await new Promise(resolve => setTimeout(resolve, 130));
        const end = read();
        return {
          changed: start.map((skin, i) => skin.some((pixel, j) => pixel !== end[i][j])),
          painted: skins.every(canvas => canvas.hasAttribute('data-globe-painted')),
          frozenCopy: !!document.querySelector('.text-contour-ghosts .case-miniature'),
        };
      });
      assert(spin.changed.length === 6 && spin.changed.every(Boolean) && spin.painted && !spin.frozenCopy,
        `Both project surfaces must turn during the live contour: ${JSON.stringify(spin)}`);
      await page.waitForFunction(() => !document.querySelector('.case-miniature[data-live-contour-active]'));
      await themeToggle.click();
      await page.waitForFunction(() => document.querySelector('.case-miniature[data-live-contour-active]'));
      await page.waitForFunction(() => !document.querySelector('.case-miniature[data-live-contour-active]'));
    }
    await pipeline.click();
    if (!reduce) {
      await page.waitForFunction(selector => document.querySelector(selector)?.dataset.caseFlight === 'true', selector);
    }
    await face.getByRole('heading', { name: 'Aegis Animation Pipeline' }).waitFor();
    await page.waitForFunction(async () => {
      const { caseStudyLens } = await import('/prerak-portfolio/src/state/caseStudyLens.js');
      return caseStudyLens.sample(performance.now()) >= .999;
    });
    const docked = await projectCenters();
    if (name !== 'portrait') assert(docked.every(([x]) => Math.abs(x - docked[0][0]) < 8), 'Open project moons should form the vertical dock');
    const rimError = await page.evaluate(async () => {
      const { caseStudyLens } = await import('/prerak-portfolio/src/state/caseStudyLens.js');
      const { caseStudyRim, caseStudySurface } = await import('/prerak-portfolio/src/data/caseStudyArt.js');
      const portrait = innerWidth < innerHeight;
      const surface = caseStudyLens.getSurface() ?? caseStudySurface(innerWidth, innerHeight,
        { left: 0, top: 0, width: innerWidth, height: innerHeight }, portrait, false, 1);
      const marker = document.querySelector('.chapter-rail [aria-selected="true"] .chapter-celestial-marker').getBoundingClientRect();
      const x = marker.left + marker.width / 2;
      const y = marker.top + marker.height / 2;
      return Math.abs(portrait ? y - caseStudyRim(surface, x, true) : x - caseStudyRim(surface, y));
    });
    assert(rimError < 7, `The active marker should sit on the painted rim, error: ${rimError}px`);
    if (!reduce) {
      const spinDifference = await page.evaluate(() => Promise.race([
        new Promise(resolve => { window.sampleCaseSpin = resolve; }),
        new Promise(resolve => setTimeout(() => resolve(0), 8000)),
      ]));
      assert(spinDifference > 1, 'Opened satellite pigment must continue turning at a settled position');
    }
    assert.equal(await pipeline.getAttribute('aria-pressed'), 'true');
    const carousel = face.locator('.chronicle-carousel');
    await carousel.waitFor();
    assert.equal(await carousel.locator('.chronicle-dots button').count(), 2);
    const bounds = await face.boundingBox();
    assert(bounds && bounds.height > 120 && bounds.x >= 0 && bounds.y >= 0);
    assert(await face.locator('.case-passages').evaluate(element => element.clientHeight) > 40);
    assert.equal(await face.evaluate(element => {
      const face = element.getBoundingClientRect();
      return [...document.querySelectorAll('.chapter-rail-list button:not([aria-hidden="true"]) strong')]
        .some(label => {
          if (!label.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return false;
          const rect = label.getBoundingClientRect();
          return rect.left < face.right - 2 && rect.right > face.left + 2
            && rect.top < face.bottom - 2 && rect.bottom > face.top + 2;
        });
    }), false, 'The curved chapter rail must remain clear of the reading surface');
    await page.waitForFunction(() => !document.querySelector('.archive-viewport')?.dataset.textContentPhase);
    await page.screenshot({ path: `${output}/${name}-open.png` });
    await face.getByRole('button', { name: 'Topology' }).click();
    await face.getByRole('region', { name: /: Topology$/ }).waitFor();
    if (!reduce) {
      await page.waitForFunction(() => {
        const active = document.querySelector('.case-passages [data-position="0"]');
        return document.querySelector('.text-contour-ghosts h4') && active?.querySelector('h4').style.maskImage
          && !active.querySelector('.chronicle-glass').style.maskImage
          && !document.querySelector('.case-passages .chronicle-lens').style.maskImage;
      });
      await page.waitForFunction(() => !document.querySelector('.archive-viewport').dataset.textContentPhase);
    }
    const next = face.getByRole('button', { name: 'Next passage' });
    await next.click();
    await carousel.locator('.chronicle-dots button:nth-child(2)[aria-current]').waitFor();
    await carousel.getByRole('heading', { name: 'Ingest Service' }).waitFor();
    await plugin.click();
    await telemetry.click();
    await face.getByRole('button', { name: 'Stack' }).click();
    await face.getByRole('heading', { name: 'Aegis Telemetry Analytics Tool' }).waitFor();
    assert.equal(await telemetry.getAttribute('aria-pressed'), 'true');
    await page.waitForFunction(() => document.querySelector('.case-passages')?.dataset.mode === 'Stack');
    await page.mouse.click(4, 110);
    await page.waitForFunction(() => document.querySelector('#case-engraving')?.getAttribute('aria-hidden') === 'true');
    if (!reduce) await page.waitForFunction(selector => !document.querySelector(selector)?.dataset.caseFlight, selector);
    await page.waitForFunction(async () => {
      const { caseStudyLens } = await import('/prerak-portfolio/src/state/caseStudyLens.js');
      return !caseStudyLens.isMoving(performance.now()) && caseStudyLens.sample(performance.now()) === 0;
    });
    const returned = await projectCenters();
    returned.forEach(([x, y], index) => assert(Math.hypot(x - diagonal[index][0], y - diagonal[index][1]) < 3,
      'Each project moon should return to its exact closed position'));
    await page.getByRole('tab', { name: 'Cores', exact: true }).click();
    await page.getByRole('heading', { name: 'Cores', exact: true }).waitFor();
    assert.deepEqual(errors, []);
    console.log(`${name}: project flight, passages, latest selection and dismissal passed`);
    await page.close();
  }
} finally {
  await browser.close();
}

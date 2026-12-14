import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';

const require = createRequire(process.env.PLAYWRIGHT_PACKAGE || 'C:/Users/prera/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/package.json');
const { chromium } = require('playwright');
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const url = process.env.PREVIEW_URL || 'http://127.0.0.1:4189/prerak-portfolio/';
const output = 'tmp/chapter-titles';
const errors = [];
const failures = [];
const chapters = [['intro', 'Home'], ['cores', 'Cores'], ['projects', 'Portfolio Projects'], ['professional', 'Experience'],
  ['education', 'Education'], ['personal', 'Field Notes'], ['contact', 'Contact']];
const landscape = [[844, 390, 'default'], [568, 320, 'fall-light']];
const viewports = process.argv.includes('--landscape-only') ? landscape : [[1440, 900, 'default'], [390, 844, 'winter-light'], ...landscape];
await mkdir(output, { recursive: true });

try {
  for (const [width, height, theme] of viewports) {
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: width < 1000, reducedMotion: 'reduce' });
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(appearance => localStorage.setItem('aegis-theme', appearance), theme);
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    const settled = chapter => page.locator(`.archive-viewport.chapter-settled[data-chapter="${chapter}"][data-chapter-copy-phase="idle"]`).waitFor({ timeout: 60000 });
    await settled('intro');
    for (const [id, navLabel] of chapters) {
      if (id !== 'intro') {
        const tab = page.getByRole('tab', { name: navLabel, exact: true });
        if (await tab.count()) await tab.click();
        else await page.locator(`#chapter-${id}`).evaluate(marker => window.scrollTo(0, marker.getBoundingClientRect().top + window.scrollY));
        await settled(id);
      }
      const chapter = page.locator('.archive-scene[aria-hidden="false"]');
      const title = chapter.getByRole('heading', { name: id === 'intro' ? 'Full Stack Developer' : navLabel, exact: true });
      await title.waitFor();
      assert.equal(await chapter.locator('.archive-chapter-title').count(), 1);
      const info = await title.evaluate(async heading => {
        await document.fonts.ready;
        const bounds = heading.getBoundingClientRect();
        const overlap = rect => rect.right > bounds.left && rect.left < bounds.right && rect.top < bounds.bottom && rect.bottom > bounds.top;
        const titleOnly = heading.classList.contains('scene-chapter-title');
        const chrome = Array.from(document.querySelectorAll('.archive-identity, .archive-header-actions, .theme-icon-row, .chapter-rail-list [role="tab"]'));
        return { box: bounds.toJSON(), font: getComputedStyle(heading).fontFamily, loaded: [...document.fonts].some(face => face.family === 'American Text' && face.status === 'loaded'),
          clashes: titleOnly ? chrome.filter(control => control.checkVisibility({ checkVisibilityCSS: true, checkOpacity: true }) && overlap(control.getBoundingClientRect()))
            .map(control => ({ label: control.getAttribute('aria-label') || control.textContent, box: control.getBoundingClientRect().toJSON() })) : [] };
      });
      if (!info.font.includes('American Text') || !info.loaded || info.clashes.length || info.box.left < 0
        || info.box.right > width + 1 || info.box.top < 0 || info.box.bottom > height + 1) failures.push({ width, height, id, ...info });
      if (id !== 'intro') await page.screenshot({ path: `${output}/${width}-${id}.png` });
    }
    await page.close();
    console.log(`${width}x${height} ${theme}: checked all seven chapter headings`);
  }
  assert.deepEqual(failures, []);
  assert.deepEqual(errors, []);
} finally { await browser.close(); }

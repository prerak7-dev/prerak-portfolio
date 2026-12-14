import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
const require = createRequire(process.env.PLAYWRIGHT_PACKAGE || 'C:/Users/prera/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/package.json');
const { chromium } = require('playwright');
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const errors = [];
await mkdir('tmp/home-choreography', { recursive: true });
const url = process.env.PREVIEW_URL || 'http://127.0.0.1:4189/prerak-portfolio/';
try {
  const viewports = process.argv.includes('--interruption-only') ? [] : process.argv.includes('--smoke')
    ? [[1440, 900], [390, 844]] : [[1440, 900], [390, 844], [320, 568], [844, 390], [568, 320]];
  for (const [width, height] of viewports) {
    const page = await browser.newPage({ viewport: { width, height }, isMobile: width < 1000, hasTouch: width < 1000 });
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.querySelector('.archive-viewport')?.dataset.homeIntroStage === 'identity');
    const origin = await page.evaluate(() => {
      const rect = selector => document.querySelector(selector).getBoundingClientRect().toJSON();
      return { identity: rect('.archive-identity'), role: rect('.intro-role-orbit'), header: rect('.archive-header'),
        roleHidden: document.querySelector('.intro-role-orbit').hasAttribute('data-home-awaiting'),
        mottoHidden: document.querySelector('.intro-manifesto').hasAttribute('data-home-awaiting') };
    });
    assert(origin.identity.top >= origin.header.top && origin.identity.bottom <= origin.header.bottom + 1,
      `${width}: identity did not start in the header`);
    assert(origin.roleHidden && origin.mottoHidden);
    await page.evaluate(() => {
      window.identityPositions = [];
      const alpha = node => {
        const id = node?.style.maskImage.match(/#([^"\)]+)/)?.[1];
        const mask = id && document.getElementById(id);
        const filterId = mask?.querySelector('rect')?.getAttribute('filter').match(/#([^\)]+)/)?.[1];
        const filter = filterId && document.getElementById(filterId);
        const pattern = id && document.getElementById(`${id}-field`);
        return filter ? { id: filterId, intercept: Number(filter.querySelector('feFuncA').getAttribute('intercept')),
          origin: [pattern?.getAttribute('x'), pattern?.getAttribute('y')].join(':') } : null;
      };
      const sample = () => {
        const node = document.querySelector('.archive-identity');
        const box = node.getBoundingClientRect();
        window.identityPositions.push({ x: box.x, y: box.y, animations: node.getAnimations().length,
          stage: document.querySelector('.archive-viewport').dataset.homeIntroStage,
          identity: alpha(node), role: alpha(document.querySelector('.intro-role-orbit')),
          motto: alpha(document.querySelector('.intro-manifesto')) });
        window.identitySample = requestAnimationFrame(sample);
      };
      sample();
    });
    await page.waitForTimeout(900);
    await page.screenshot({ path: `tmp/home-choreography/${width}-identity.png` });
    await page.waitForFunction(() => document.querySelector('.archive-viewport').dataset.homeIntroStage === 'complete');
    await page.waitForFunction(() => document.querySelector('.archive-viewport').dataset.chapterCopyPhase === 'idle');
    const final = await page.evaluate(() => {
      const rect = selector => document.querySelector(selector).getBoundingClientRect().toJSON();
      return { identity: rect('.archive-identity'), header: rect('.archive-header'), motto: rect('.intro-manifesto'),
        avatarShadow: getComputedStyle(document.querySelector('.archive-identity .profile-avatar')).boxShadow,
        avatarFilter: getComputedStyle(document.querySelector('.archive-identity .profile-avatar')).filter,
        transform: document.querySelector('.archive-identity').style.transform,
        masks: document.querySelectorAll('[data-chapter-text-mask]').length,
        hidden: document.querySelectorAll('[data-home-awaiting]').length };
    });
    assert.equal(final.transform, ''); assert.equal(final.masks, 0); assert.equal(final.hidden, 0);
    const positions = await page.evaluate(() => { cancelAnimationFrame(window.identitySample); return window.identityPositions; });
    assert(positions.some(position => position.stage === 'identity'), 'Profile did not lead the sequence');
    assert(positions.some(position => position.stage === 'role' && position.role), 'Role did not get a contour entry');
    assert(positions.some(position => position.stage === 'motto'), 'Motto did not follow the role');
    const filters = new Set(positions.flatMap(position => position.identity ? [position.identity.id] : []));
    assert.equal(filters.size, 1, 'Profile must use exactly one contour reveal');
    assert([...filters][0].includes('identity-incoming-filter'), 'Profile must not dissolve out');
    for (const channel of ['role', 'motto']) {
      const faces = positions.flatMap(position => position[channel] || []);
      assert(faces.length > 2, `${channel}: reveal was sampled`);
      assert.equal(new Set(faces.map(face => face.origin)).size, 1, `${channel}: contour should ride with the Home anchor`);
      assert(faces.every((face, i) => i === 0 || face.intercept >= faces[i - 1].intercept), `${channel}: reveal progress must not stutter backwards`);
    }
    assert.equal(final.avatarShadow, 'none');
    assert.equal(final.avatarFilter, 'none');
    for (const position of positions) {
      assert.equal(position.animations, 0, 'Identity retained a motion animation');
      assert(Math.abs(position.x - final.identity.x) < 1 && Math.abs(position.y - final.identity.y) < 1,
        `${width}: identity moved out of its final position`);
    }
    assert(final.identity.top >= final.header.top && final.identity.bottom <= final.header.bottom + 1);
    await page.screenshot({ path: `tmp/home-choreography/${width}-complete.png` });
    console.log(JSON.stringify({ width, height, choreography: 'passed', final }));
    await page.close();
  }
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.querySelector('.archive-viewport')?.dataset.homeIntroStage === 'role');
  // The rail is intentionally inert until the first Home intro has finished.
  await page.evaluate(() => scrollTo(0, (document.documentElement.scrollHeight - innerHeight) / 6));
  await page.waitForFunction(() => document.querySelector('.archive-viewport').dataset.chapterCopyPhase === 'exiting');
  for (const selector of ['.intro-manifesto', '.intro-gate-entry', '.lore-parchment']) {
    assert(await page.locator(selector).evaluate(node => node.hasAttribute('data-home-awaiting')), `Unrevealed Home text flashed during interruption: ${selector}`);
  }
  await page.waitForFunction(() => {
    const mask = document.querySelector('.intro-role-orbit')?.style.maskImage.match(/#([^"\)]+)/)?.[1];
    return mask && document.getElementById(mask)?.querySelector('rect')?.getAttribute('filter').includes('role-departure-incoming-filter');
  });
  await page.waitForFunction(() => document.querySelector('.archive-viewport').dataset.chapter === 'cores' && document.querySelector('.archive-viewport').dataset.chapterCopyPhase === 'idle');
  assert.equal(await page.locator('.archive-identity').evaluate(node => node.style.transform), '');
  await page.getByRole('tab', { name: 'Home', exact: true }).click();
  await page.waitForFunction(() => document.querySelector('.archive-viewport').dataset.homeIntroStage === 'role');
  assert.equal(await page.locator('.archive-identity').evaluate(node => node.style.transform), '');
  await page.waitForFunction(() => document.querySelector('.archive-viewport').dataset.chapterCopyPhase === 'idle');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.querySelector('.archive-viewport')?.dataset.homeIntroStage === 'role');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForFunction(() => document.querySelector('.archive-viewport').dataset.chapterCopyPhase === 'idle');
  assert.equal(await page.locator('[data-home-awaiting]').count(), 0);
  assert.equal(await page.locator('.archive-identity').evaluate(node => node.style.transform), '');
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({ interruption: 'passed', reducedMotion: 'passed', errors }));
} finally { await browser.close(); }

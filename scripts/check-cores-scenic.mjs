import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';

const require = createRequire(process.env.PLAYWRIGHT_PACKAGE || 'C:/Users/prera/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/package.json');
const { chromium } = require('playwright');
const sharp = require('sharp');
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const url = process.env.PREVIEW_URL || 'http://127.0.0.1:4187/prerak-portfolio/';
const output = 'tmp/scenic-cores';
const errors = [];
await mkdir(output, { recursive: true });

const idle = page => page.waitForFunction(() => {
  const root = document.querySelector('.archive-viewport');
  return root?.dataset.chapterCopyPhase === 'idle' && root.classList.contains('chapter-settled')
    && !root.dataset.textContentPhase && !root.dataset.textDissolving && !document.querySelector('.text-contour-ghosts')
    && !document.documentElement.classList.contains('theme-contour-transition-active');
});
const chapter = async (page, name, id) => {
  await page.getByRole('tab', { name, exact: true }).focus();
  await page.keyboard.press('Enter');
  await page.waitForFunction(id => document.querySelector('.archive-viewport')?.dataset.chapter === id, id);
  await idle(page);
};
const enter = async page => {
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(url);
  await page.waitForFunction(() => !document.querySelector('#boot-loader')
    && document.querySelector('.chapter-rail')?.dataset.entryPhase === 'complete');
  await chapter(page, 'Cores', 'cores');
  await page.locator('.core-orbit[data-paint-mask="ready"]').waitFor();
};
const details = page => page.locator('.archive-viewport .core-detail-copy');
const hoverCore = async (page, index) => {
  const box = await page.locator(`#core-sun-${index}`).boundingBox();
  assert(box, 'Sun title is not visible');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
};
const selected = async (page, index) => {
  await page.waitForFunction(index => document.querySelector(`#core-sun-${index}`)?.getAttribute('aria-expanded') === 'true', index);
  await idle(page);
};
const inspect = async page => {
  const result = await page.evaluate(() => {
    const box = node => node.getBoundingClientRect().toJSON();
    const scene = document.querySelector('.archive-viewport .contour-cores');
    const buttons = [...scene.querySelectorAll('.core-sun')];
    const heading = scene.querySelector('.cores-chapter-heading');
    const detail = scene.querySelector('.core-detail');
    return {
      labels: buttons.map(node => ({ box: box(node), text: box(node.querySelector('.core-sun-name')), overflow: node.scrollWidth - node.clientWidth })),
      heading: box(heading), headingOverflow: heading.scrollHeight - heading.clientHeight,
      title: heading.querySelector('h2').textContent,
      passage: heading.querySelector('p').textContent,
      font: getComputedStyle(heading.querySelector('h2')).fontFamily,
      subtitleFont: getComputedStyle(heading.querySelector('p')).fontFamily,
      hasRail: !!scene.querySelector('.core-orbit-rail'),
      reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
      engravings: [...scene.querySelectorAll('.core-sun-engraving')].map(node => node.textContent),
      moons: [...scene.querySelectorAll('.core-satellite')].map(node => ({
        title: node.querySelector('strong').textContent,
        greek: node.querySelector('small').textContent,
        size: box(node.querySelector('.core-orbiting-moon')).width,
        baseSize: parseFloat(getComputedStyle(node.querySelector('.core-orbiting-moon')).width),
        fonts: [...node.querySelectorAll('.core-moon-caption strong, .core-moon-caption small')]
          .map(label => getComputedStyle(label).fontFamily),
        box: box(node),
        disc: box(node.querySelector('.core-orbiting-moon')),
        caption: box(node.querySelector('.core-moon-caption')),
        text: [...node.querySelectorAll('.core-moon-caption strong, .core-moon-caption small')].flatMap(label => {
          const range = document.createRange();
          range.selectNodeContents(label);
          return [...range.getClientRects()].map(rect => rect.toJSON());
        }),
        loaded: !!node.querySelector('[data-current="true"] img')?.naturalWidth,
      })),
      detail: box(detail), detailOverflow: detail.scrollHeight - detail.clientHeight,
      detailText: detail.textContent, image: document.querySelector('.cores-plate img').currentSrc,
      lore: document.querySelector('.lore-toggle').getAttribute('aria-expanded') === 'true' ? box(document.querySelector('.lore-parchment')) : null,
    };
  });
  const { width, height } = page.viewportSize();
  const portrait = width <= 1100 && height > width;
  const short = height <= (portrait ? 680 : 550);
  assert.equal(result.title, 'Cores');
  assert.equal(result.hasRail, false, 'The shared orbit should have no visible rail');
  assert.equal(result.subtitleFont, result.font, 'The subheading must use the chapter title typeface');
  assert.match(result.passage, /^T\.A\. Barron .*The Merlin Saga.*three hold dearest to me\.$/);
  assert.deepEqual(result.engravings, ['Pistis', 'Andreia', 'Thauma']);
  assert.deepEqual(result.moons.map(({ title, greek }) => [title, greek]), [
    ['Gratitude', 'Eucharistia'], ['Knowledge', 'Gnosis and Sophia'], ['Kindness', 'Philanthropia'],
    ['Hope', 'Elpis'], ['Love', 'Agape'],
  ]);
  assert(result.moons.slice(0, 4).every(moon => moon.size < result.moons[4].size), 'Love is not the largest moon');
  assert(result.headingOverflow <= 1, `Heading overflows at ${width}x${height}: ${JSON.stringify(result)}`);
  assert(result.detailOverflow <= 1, `Details overflow at ${width}x${height}: ${JSON.stringify(result)}`);
  const separate = (a, b) => a.right <= b.left + 1 || b.right <= a.left + 1 || a.bottom <= b.top + 1 || b.bottom <= a.top + 1;
  assert(separate(result.heading, result.detail), 'Heading overlaps details');
  for (const [index, { box, text, overflow }] of result.labels.entries()) {
    assert(box.left >= 0 && box.right <= width + 1 && box.top >= 0 && box.bottom <= height,
      `Title outside viewport at ${width}x${height}: ${JSON.stringify(box)} (${result.image})`);
    assert(box.height >= 44 && overflow <= 1 && text.width <= box.width + 1, `Title does not fit: ${JSON.stringify(result.labels[index])}`);
    assert(separate(box, result.detail), 'Details overlap a sun title');
    result.labels.slice(index + 1).forEach(other => assert(separate(box, other.box), 'Sun hit boxes overlap'));
  }
  for (const [index, moon] of result.moons.entries()) {
    assert.deepEqual(moon.fonts, [result.font, result.font], 'Both moon labels must use the title typeface');
    assert.equal(moon.baseSize, 1.5 * (index === 4 ? (short ? 25 : portrait ? 34 : 44) : short ? 18 : portrait ? 25 : 31));
    assert(moon.loaded && moon.box.left >= 0 && moon.box.right <= width && moon.box.top >= 0 && moon.box.bottom <= height,
      `Moon is missing or out of frame: ${JSON.stringify(moon)}`);
    assert(moon.disc.left >= moon.box.left && moon.disc.right <= moon.box.right
      && separate(moon.caption, moon.disc), 'The caption detached from its moon');
    if (result.reducedMotion && portrait && width <= 430) {
      for (const other of result.moons.slice(index + 1)) {
        assert(moon.text.every(a => other.text.every(b => separate(a, b))),
          `Moon captions overlap at ${width}x${height}: ${JSON.stringify([moon, other])}`);
      }
    }
  }
  if (result.lore && width >= 1200 && height >= 600) {
    assert(result.lore.top >= 80, 'Lore crosses the header');
    assert(separate(result.lore, result.detail), 'Lore crosses the core details');
    result.labels.forEach(({ box }) => assert(separate(result.lore, box), 'Lore crosses a sun title'));
  }
  return result;
};

try {
  for (const [width, height] of process.argv.includes('--orbit-only') ? [] : [[1440, 900], [390, 844], [320, 568], [844, 390], [568, 320], [768, 1024]]) {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce', hasTouch: width < 1000 });
    await enter(page);
    for (let index = 0; index < 3; index++) {
      await page.locator(`#core-sun-${index}`).click();
      await selected(page, index);
      await inspect(page);
    }
    if (width >= 1200 && await page.locator('.lore-toggle').getAttribute('aria-expanded') === 'false') {
      await page.locator('.lore-toggle').click();
      await idle(page);
      await inspect(page);
    }
    const path = `${output}/${width}x${height}.png`;
    await page.screenshot({ path });
    const stats = await sharp(path).stats();
    assert(stats.channels.some(channel => channel.stdev > 20), 'Blank scene');
    if (width === 390) {
      const love = await page.locator('.core-satellite[data-love="true"] .core-orbiting-moon').boundingBox();
      await page.touchscreen.tap(love.x + love.width / 2, love.y + love.height / 2);
      assert.equal(await page.locator('.core-orbit').getAttribute('data-paused'), 'true');
      await page.touchscreen.tap(8, height * .52);
      assert.equal(await page.locator('.core-orbit').getAttribute('data-paused'), 'false');
    }
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !document.querySelector('.core-detail').textContent);
    console.log(JSON.stringify({ width, height, layout: 'pass' }));
    await page.close();
  }

  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await enter(page);
  const stage = page.locator('.core-orbit');
  const poses = () => stage.locator('.core-orbiting-moon img').evaluateAll(images =>
    images.filter(image => image.parentElement.dataset.current === 'true').map(image => getComputedStyle(image).rotate));
  const depths = () => stage.locator('.core-satellite').evaluateAll(items => items.map(item =>
    item.style.getPropertyValue('--orbit-scale')));
  const before = await poses();
  await page.waitForFunction(before => [...document.querySelectorAll('.core-orbiting-moon [data-current="true"] img')]
    .some((image, i) => getComputedStyle(image).rotate !== before[i]), before);
  const rear = stage.locator('.core-satellite[data-rear="true"]').first();
  assert.match(await rear.evaluate(node => getComputedStyle(node).maskImage), /data:image\/png/);
  await page.locator('.core-satellite[data-occluded="true"]').first().waitFor({ state: 'attached' });
  const visibleDisc = stage.locator('.core-satellite[data-rear="false"] .core-orbiting-moon').first();
  const target = await visibleDisc.boundingBox();
  await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2);
  await stage.and(page.locator('[data-paused="true"]')).waitFor();
  const frozen = await depths();
  const spinning = await poses();
  await page.waitForTimeout(300);
  assert.deepEqual(await depths(), frozen, 'Hover must pause the shared orbit');
  assert((await poses()).every((angle, index) => angle !== spinning[index]), 'Every moon should keep spinning while hovered');
  await page.mouse.down();
  await page.mouse.up();
  assert.equal(await stage.locator('[aria-pressed="true"]').count(), 1);
  await page.mouse.move(500, 100);
  await stage.and(page.locator('[data-paused="false"]')).waitFor();
  await page.waitForTimeout(300);
  assert.notDeepEqual(await depths(), frozen, 'Leaving a moon should resume its orbit');
  await page.getByRole('switch', { name: 'Light appearance' }).click();
  await page.waitForFunction(() => document.querySelectorAll('.core-orbiting-moon[data-live-contour-active]').length === 5);
  const handoff = await stage.locator('.core-orbiting-moon').first().evaluate(async moon => {
    const frame = () => {
      const skins = [...moon.querySelectorAll('[data-live-contour-role]')];
      const mask = skins[0] && getComputedStyle(skins[0]).maskImage.match(/#([^"')]+)/)?.[1];
      const pattern = mask && document.getElementById(`${mask}-field`);
      return {
        turn: skins.map(skin => getComputedStyle(skin.querySelector('img')).rotate),
        x: pattern?.getAttribute('x'),
      };
    };
    const start = frame();
    for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame);
    return { start, end: frame(), cloned: !!document.querySelector('.text-contour-ghosts .core-orbiting-moon') };
  });
  for (const { turn, x } of [handoff.start, handoff.end]) {
    assert(turn.length === 2 && turn[0] === turn[1] && x, 'Both theme textures must share one masked spin phase');
  }
  assert.notEqual(handoff.start.turn[0], handoff.end.turn[0], 'Theme change froze the moon texture');
  assert.notEqual(handoff.start.x, handoff.end.x, 'Dissolve mask did not follow the moving moon');
  assert.equal(handoff.cloned, false, 'Theme dissolve produced a frozen copy of a moon');
  await idle(page);
  await page.screenshot({ path: `${output}/shared-orbit.png` });
  if (process.argv.includes('--orbit-only')) {
    console.log('PASS: latent orbit, independent spin, rear matte, hover pause, and live theme masks');
    await page.close();
  } else {
  assert.deepEqual(await page.locator('.core-sun-name').allTextContents(), ['Belief', 'Courage', 'Wonder']);
  await hoverCore(page, 0);
  await page.waitForFunction(() => document.querySelector('.archive-viewport').dataset.textContentPhase === 'entering');
  assert(await details(page).evaluate(node => getComputedStyle(node).maskImage.includes('text-contour-')), 'Missing contour entry');
  await selected(page, 0);
  await page.mouse.move(500, 100);
  assert.match(await details(page).innerText(), /Trust what is possible/, 'Details disappear when leaving the title');
  await hoverCore(page, 1);
  await page.waitForFunction(() => document.querySelector('.archive-viewport').dataset.textContentPhase === 'exiting');
  const outgoing = await page.locator('.text-contour-ghosts').innerText();
  assert.match(outgoing, /Trust what is possible/);
  assert(!/\bCores\b|The Merlin Saga|Portfolio Projects|Pistis|Gratitude/i.test(outgoing), 'Unchanged text was rewritten');
  await hoverCore(page, 2);
  await selected(page, 2);
  assert.match(await details(page).innerText(), /Stay curious/, 'Rapid hover did not keep the latest selection');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('.core-detail').textContent);
  await idle(page);
  await page.locator('#core-sun-1').focus();
  await selected(page, 1);
  assert.match(await details(page).innerText(), /Step into the unknown/);

  await hoverCore(page, 0);
  await chapter(page, 'Portfolio Projects', 'projects');
  await page.mouse.move(500, 100);
  await chapter(page, 'Cores', 'cores');
  assert.equal(await page.locator('.core-detail').textContent(), '', 'Stale hover survived a chapter change');
  await hoverCore(page, 2);
  await selected(page, 2);
  for (const name of ['Winter', 'Spring', 'Fall', 'Monochrome']) {
    await page.getByRole('button', { name, exact: true }).click();
    await idle(page);
    for (let mode = 0; mode < 2; mode++) {
      await page.getByRole('switch', { name: 'Light appearance' }).click();
      await idle(page);
      await inspect(page);
      assert.match(await details(page).innerText(), /Stay curious/, 'Theme change lost the selected core');
    }
  }
  for (const [width, height] of [[1200, 600], [1920, 1080], [390, 844], [844, 390], [320, 568], [568, 320]]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(450);
    await inspect(page);
  }
  assert.deepEqual(errors, []);
  console.log('PASS: scoped contour reveals, rapid hover, keyboard dismissal, chapter interruption, all appearances, and rotation');
  await page.close();
  }
} finally {
  await browser.close();
}

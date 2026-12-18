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
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction(() => !document.querySelector('#boot-loader')
    && document.querySelector('.chapter-rail')?.dataset.entryPhase === 'complete', null, { timeout: 60000 });
  await chapter(page, 'Cores', 'cores');
  await page.locator('.core-atlas[data-atlas-ready]').waitFor();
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
    const overflow = node => Math.max(0, ...[...node.children].filter(child => !child.matches('.core-mist-veil')).map(child =>
      box(child).bottom - box(node).bottom));
    return {
      labels: buttons.map(node => ({ box: box(node), text: box(node.querySelector('.core-sun-name')) })),
      heading: box(heading), headingOverflow: overflow(heading),
      title: heading.querySelector('h2').textContent,
      passage: heading.querySelector('p').textContent,
      font: getComputedStyle(heading.querySelector('h2')).fontFamily,
      subtitleFont: getComputedStyle(heading.querySelector('p')).fontFamily,
      wash: scene.querySelector('.core-reading-layer .core-mist-veil') !== null,
      engravings: [...scene.querySelectorAll('.core-sun-engraving')].map(node => node.textContent),
      moons: [...scene.querySelectorAll('.core-satellite')].map(node => ({
        label: node.querySelector('button').getAttribute('aria-label'),
        size: parseFloat(getComputedStyle(node.querySelector('.core-atlas-moon')).width),
        box: box(node),
        loaded: !!node.querySelector('[data-current="true"] img')?.naturalWidth,
      })),
      detail: box(detail), detailOverflow: overflow(detail),
      detailText: detail.textContent, image: document.querySelector('.cores-plate img').currentSrc,
      lore: document.querySelector('.lore-toggle').getAttribute('aria-expanded') === 'true' ? box(document.querySelector('.lore-parchment')) : null,
    };
  });
  const { width, height } = page.viewportSize();
  assert.equal(result.title, 'Cores');
  assert.match(result.subtitleFont, /system-ui/);
  assert.match(result.font, /Morrison/);
  assert.equal(result.wash, false);
  assert.match(result.passage, /^T\.A\. Barron .*The Merlin Saga.*three hold dearest to me\.$/);
  assert.deepEqual(result.engravings, ['Pistis', 'Andreia', 'Thauma']);
  assert.deepEqual(result.moons.map(({ label }) => label), [
    'Gratitude, Eucharistia', 'Knowledge, Gnosis and Sophia', 'Kindness, Philanthropia',
    'Hope, Elpis', 'Love, Agape',
  ]);
  assert(result.moons.slice(0, 4).every(moon => moon.size < result.moons[4].size), 'Love is not the largest moon');
  assert(result.headingOverflow <= 1, `Heading overflows at ${width}x${height}: ${JSON.stringify(result)}`);
  assert(result.detailOverflow <= 1, `Details overflow at ${width}x${height}: ${JSON.stringify(result)}`);
  const separate = (a, b) => a.right <= b.left + 1 || b.right <= a.left + 1 || a.bottom <= b.top + 1 || b.bottom <= a.top + 1;
  assert(separate(result.heading, result.detail), 'Heading overlaps details');
  for (const [index, { box, text }] of result.labels.entries()) {
    assert(box.left >= 0 && box.right <= width + 1 && box.top >= 0 && box.bottom <= height,
      `Title outside viewport at ${width}x${height}: ${JSON.stringify(box)} (${result.image})`);
    assert(box.height >= 44 && text.width <= box.width + 1, `Title does not fit: ${JSON.stringify(result.labels[index])}`);
    assert(separate(box, result.detail), 'Details overlap a sun title');
    result.labels.slice(index + 1).forEach(other => assert(separate(box, other.box), 'Sun hit boxes overlap'));
  }
  for (const [index, moon] of result.moons.entries()) {
    assert(moon.loaded && moon.box.left >= 0 && moon.box.right <= width && moon.box.top >= 0 && moon.box.bottom <= height,
      `Moon is missing or out of frame: ${JSON.stringify(moon)}`);
    assert(separate(result.heading, moon.box), `Moon crosses the passage at ${width}x${height}: ${moon.label}`);
    for (const other of result.moons.slice(index + 1)) {
      assert(separate(moon.box, other.box), `Moon targets overlap at ${width}x${height}: ${moon.label}, ${other.label}`);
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
  const dismissalOnly = process.argv.includes('--dismiss-only');
  const layouts = dismissalOnly ? [[390, 844]] : [[1440, 900], [390, 844], [320, 568], [844, 390], [568, 320], [768, 1024]];
  for (const [width, height] of process.argv.includes('--atlas-only') ? [] : layouts) {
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
      await page.getByRole('button', { name: 'Love, Agape' }).tap();
      await page.getByText('Care for others without making that care something they have to earn.').waitFor();
      await inspect(page);
      const headingBox = await page.locator('.cores-chapter-heading h2').boundingBox();
      await page.touchscreen.tap(headingBox.x + headingBox.width / 2, headingBox.y + headingBox.height / 2);
      await page.waitForFunction(() => !document.querySelector('.core-detail').textContent);
    }
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !document.querySelector('.core-detail').textContent);
    console.log(JSON.stringify({ width, height, layout: 'pass' }));
    await page.close();
  }

  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await enter(page);
  const stage = page.locator('.core-atlas');
  const poses = () => stage.locator('.core-atlas-moon img').evaluateAll(images =>
    images.filter(image => image.parentElement.dataset.current === 'true').map(image => getComputedStyle(image).rotate));
  const anchors = () => stage.locator('.core-satellite').evaluateAll(items => items.map(item =>
    ['--core-left', '--core-top'].map(key => item.style.getPropertyValue(key))));
  const before = await poses();
  await page.waitForFunction(before => [...document.querySelectorAll('.core-atlas-moon [data-current="true"] img')]
    .some((image, i) => getComputedStyle(image).rotate !== before[i]), before);
  const fixed = await anchors();
  const love = page.getByRole('button', { name: 'Love, Agape' });
  const target = await love.boundingBox();
  await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2);
  await page.waitForFunction(() => parseFloat(getComputedStyle(document.querySelector('#core-moon-4 .core-moon-assembly')).scale) > 1.05);
  await page.getByText('Care for others without making that care something they have to earn.').waitFor();
  await idle(page);
  await page.screenshot({ path: `${output}/atlas-dark.png` });
  assert.deepEqual(await anchors(), fixed, 'The moons drifted off their anchors');
  const layerTravel = () => stage.evaluate(node => parseFloat(node.style.getPropertyValue('--atlas-depth-x')));
  await page.mouse.move(1420, 410);
  await page.waitForFunction(() => parseFloat(document.querySelector('.core-atlas').style.getPropertyValue('--atlas-depth-x')) > 2);
  await page.waitForFunction(() => !document.querySelector('.core-detail').textContent);
  const rightTravel = await layerTravel();
  await page.mouse.move(20, 410);
  await page.waitForFunction(() => parseFloat(document.querySelector('.core-atlas').style.getPropertyValue('--atlas-depth-x')) < -2);
  assert(rightTravel > 2 && await layerTravel() < -2, 'Atlas does not have its own foreground parallax');
  await page.getByRole('switch', { name: 'Light appearance' }).click();
  await page.waitForFunction(() => document.querySelectorAll('.core-atlas-moon[data-live-contour-active]').length === 5);
  const handoff = await stage.locator('.core-atlas-moon').first().evaluate(async moon => {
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
    return { start, end: frame(), cloned: !!document.querySelector('.text-contour-ghosts .core-atlas-moon') };
  });
  for (const { turn, x } of [handoff.start, handoff.end]) {
    assert(turn.length === 2 && turn[0] === turn[1] && x, 'Both theme textures must share one masked spin phase');
  }
  assert.notEqual(handoff.start.turn[0], handoff.end.turn[0], 'Theme change froze the moon texture');
  assert.notEqual(handoff.start.x, handoff.end.x, 'Dissolve mask did not follow the moving moon');
  assert.equal(handoff.cloned, false, 'Theme dissolve produced a frozen copy of a moon');
  await idle(page);
  await page.screenshot({ path: `${output}/atlas-light.png` });
  if (process.argv.includes('--atlas-only') || dismissalOnly) {
    assert.deepEqual(errors, []);
    console.log('PASS: pointer exit, orbital anchors, floating spin, hover zoom, front parallax, and live theme masks');
    await page.close();
  } else {
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('.core-detail').textContent);
  await idle(page);
  assert.deepEqual(await page.locator('.core-sun-name').allTextContents(), ['Belief', 'Courage', 'Wonder']);
  await hoverCore(page, 0);
  await page.waitForFunction(() => document.querySelector('.archive-viewport').dataset.textContentPhase === 'entering');
  assert(await details(page).evaluate(node => getComputedStyle(node).maskImage.includes('text-contour-')), 'Missing contour entry');
  await selected(page, 0);
  await hoverCore(page, 1);
  await page.waitForFunction(() => document.querySelector('.archive-viewport').dataset.textContentPhase === 'exiting');
  const outgoing = await page.locator('.text-contour-ghosts').innerText();
  assert.match(outgoing, /Trust what is possible/);
  assert(!/\bCores\b|The Merlin Saga|Portfolio Projects|Pistis|Gratitude/i.test(outgoing), 'Unchanged text was rewritten');
  await hoverCore(page, 2);
  await selected(page, 2);
  assert.match(await details(page).innerText(), /Stay curious/, 'Rapid hover did not keep the latest selection');
  await page.mouse.move(500, 100);
  await page.waitForFunction(() => !document.querySelector('.core-detail').textContent);
  await idle(page);
  await hoverCore(page, 2);
  await selected(page, 2);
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
      await page.waitForFunction(() => !document.querySelector('.core-detail').textContent);
      await inspect(page);
      assert.equal(await details(page).count(), 0, 'Clicking the theme switch outside the Cores clears its description');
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

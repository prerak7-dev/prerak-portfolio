import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';

const require = createRequire(process.env.PLAYWRIGHT_PACKAGE || 'C:/Users/prera/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/package.json');
const { chromium } = require('playwright');
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const url = process.env.PREVIEW_URL || 'http://127.0.0.1:4189/prerak-portfolio/';
const titleFont = 'American Text';
const mottoFont = 'Eutemia';
const out = 'tmp/meridian-gate';
const errors = [];
await mkdir(out, { recursive: true });

const scene = '.archive-viewport';
const canvas = '.cinematic-environment > .cinematic-contour-dissolve';
const settled = (page, chapter) => page.locator(`${scene}.chapter-settled[data-chapter="${chapter}"][data-chapter-copy-phase="idle"]`)
  .waitFor({ timeout: 60000 });
const seal = page => page.getByRole('button', { name: /^Open gate to Cores/ });
const aperture = (page, minimum, source = 'seal') => page.waitForFunction(({ minimum, source, canvas }) => {
  const data = document.querySelector(canvas)?.dataset;
  return data?.dissolveSource === source && Number(data.gateAperture) > minimum;
}, { minimum, source, canvas });

async function open(theme, viewport, phone = false, checkRise = false) {
  const page = await browser.newPage({ viewport, reducedMotion: checkRise ? 'no-preference' : 'reduce', isMobile: phone, hasTouch: phone });
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error' && /shader|WebGLProgram/i.test(message.text())) errors.push(message.text()); });
  await page.addInitScript(theme => localStorage.setItem('aegis-theme', theme), theme);
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  if (checkRise) {
    const rising = await page.waitForFunction(selector => {
      const data = document.querySelector(selector)?.dataset;
      const rise = Number(data?.eclipseRise);
      return rise > .14 && rise < .76 ? Number(data.eclipseTurn) : false;
    }, canvas, { timeout: 60000 });
    const earlyTurn = await rising.jsonValue();
    await page.waitForFunction(({ canvas, earlyTurn }) => {
      const data = document.querySelector(canvas)?.dataset;
      return Number(data?.eclipseRise) === 1 && Number(data.eclipseTurn) > earlyTurn + .025;
    }, { canvas, earlyTurn });
  }
  await settled(page, 'intro');
  await page.waitForFunction(() => !document.querySelector('#boot-loader'));
  await page.getByRole('heading', { name: /^Full Stack Developer$/i }).waitFor();
  assert.equal(await page.locator('[data-home-forge], [data-home-tideline]').count(), 0);
  const title = await page.locator('.ecliptic-typography').boundingBox();
  assert(title.x >= 0 && title.y >= 60 && title.x + title.width <= viewport.width);
  const style = await page.locator('.ecliptic-word').evaluate(async (node, expected) => {
    await document.fonts.ready;
    const motto = document.querySelector('.intro-manifesto .scenic-text');
    return { family: getComputedStyle(node).fontFamily, fits: node.scrollWidth <= node.clientWidth,
      mottoFont: getComputedStyle(motto).fontFamily,
      loaded: Array.from(document.fonts).some(face => face.family === expected && face.status === 'loaded') };
  }, titleFont);
  assert(style.family.includes(titleFont) && style.mottoFont.includes(mottoFont) && style.loaded && style.fits, JSON.stringify(style));
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.locator('.gate-seal-entry[data-seal-placed="true"] .gate-seal-control').waitFor();
  return page;
}

async function hoverSeal(page) {
  const { x, y, width, height } = await seal(page).boundingBox();
  await page.mouse.move(x + width / 2, y + height / 2);
  await page.locator('.gate-seal-entry[data-seal-phase="turning"]').waitFor({ state: 'attached' });
}

async function touchSeal(page) {
  const { x, y, width, height } = await seal(page).boundingBox();
  const touch = await page.context().newCDPSession(page);
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x + width / 2, y: y + height / 2 }] });
  return () => touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

async function colorDifference(page, before, after, region) {
  return page.evaluate(async ({ screenshots, region }) => {
    const read = async src => {
      const img = new Image();
      img.src = `data:image/png;base64,${src}`;
      await img.decode();
      const surface = document.createElement('canvas');
      surface.width = innerWidth; surface.height = innerHeight;
      const context = surface.getContext('2d', { willReadFrequently: true });
      context.drawImage(img, 0, 0, innerWidth, innerHeight);
      const { x, y, w, h } = region;
      return context.getImageData(x, y, w, h).data;
    };
    const [first, second] = await Promise.all(screenshots.map(read));
    let sum = 0;
    for (let i = 0; i < first.length; i += 4) for (let j = 0; j < 3; j++) sum += Math.abs(first[i + j] - second[i + j]);
    return sum / (first.length * .75);
  }, { screenshots: [before, after].map(buffer => buffer.toString('base64')), region });
}

try {
  const desktop = await open('default', { width: 1440, height: 900 }, false, true);
  const gate = await seal(desktop).boundingBox();
  const center = gate.x + gate.width / 2;
  assert(center > 1440 * .60 && center < 1440 * .68, 'The wide seal follows the reframed gate');
  const closed = await desktop.screenshot({ path: `${out}/desktop-closed.png` });
  await hoverSeal(desktop);
  await aperture(desktop, .045);
  assert.equal(Number(await desktop.locator(canvas).getAttribute('data-dissolve-progress')), 0,
    'The chapter-wide dissolve must stay closed during the seal hover');
  await desktop.mouse.move(10, 180);
  await desktop.locator('.gate-seal-entry[data-seal-phase="idle"]').waitFor({ state: 'attached' });
  await desktop.waitForFunction(selector => !document.querySelector(selector)?.hasAttribute('data-gate-aperture'), canvas);
  await settled(desktop, 'intro');
  await hoverSeal(desktop);
  await aperture(desktop, .18);
  const partlyOpen = await desktop.screenshot({ path: `${out}/desktop-opening.png` });
  await aperture(desktop, .62, 'chapter');
  assert.equal(Number(await desktop.locator(canvas).getAttribute('data-dissolve-progress')), 0,
    'The doors must continue to open before the full scene comes through');
  assert.equal(await desktop.locator(scene).getAttribute('data-chapter'), 'intro');
  await desktop.screenshot({ path: `${out}/desktop-cores-passage.png` });
  await desktop.waitForFunction(selector => Number(document.querySelector(selector)?.dataset.dissolveProgress) > .17, canvas);
  await desktop.screenshot({ path: `${out}/desktop-cores-dissolve.png` });
  await settled(desktop, 'cores');
  const pixelChange = await colorDifference(desktop, closed, partlyOpen, { x: Math.round(center - 23), y: Math.round(gate.y - 117), w: 46, h: 270 });
  assert(pixelChange > 8, `The aperture did not visibly alter the painted stone (${pixelChange})`);
  await desktop.close();

  for (const [orientation, viewport, theme] of [
    ['portrait', { width: 390, height: 844 }, 'spring-light'],
    ['landscape', { width: 844, height: 390 }, 'default'],
  ]) {
    const phone = await open(theme, viewport, true);
    const release = await touchSeal(phone);
    await aperture(phone, .25);
    assert.equal(Number(await phone.locator(canvas).getAttribute('data-dissolve-progress')), 0);
    await phone.screenshot({ path: `${out}/${orientation}-opening.png` });
    await aperture(phone, .62, 'chapter');
    await release();
    await settled(phone, 'cores');
    await phone.close();
  }
  assert.deepEqual(errors, []);
  console.log(`PASS: eclipse rise and rotation, aperture first (mean pixel change ${pixelChange.toFixed(1)}), reversible fixed hinges, desktop and mobile Cores handoff.`);
} finally { await browser.close(); }

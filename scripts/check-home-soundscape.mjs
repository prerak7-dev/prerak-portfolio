import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(process.env.PLAYWRIGHT_PACKAGE || 'C:/Users/prera/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/package.json');
const { chromium } = require('playwright');
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const url = process.env.PREVIEW_URL || 'http://127.0.0.1:4189/prerak-portfolio/';
const errors = [];

const open = async options => {
  const page = await browser.newPage({ reducedMotion: 'reduce', ...options });
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    localStorage.setItem('aegis-theme', 'default');
    window.mixAudit = { contexts: 0, clips: [], fades: [], rates: [] };
    const rates = new WeakSet();
    const NativeContext = window.AudioContext;
    window.AudioContext = class extends NativeContext {
      constructor(...args) { super(...args); window.mixAudit.contexts++; }
      createBufferSource() {
        const source = super.createBufferSource();
        rates.add(source.playbackRate);
        const start = source.start.bind(source);
        source.start = (...args) => {
          const data = source.buffer.getChannelData(0);
          const offset = args[1] ?? 0;
          const sample = Math.round(offset * source.buffer.sampleRate);
          window.mixAudit.clips.push({ loop: source.loop, offset, duration: args[2] ?? source.buffer.duration,
            peak: Math.max(...data.slice(sample, sample + 5000).map(Math.abs)) });
          return start(...args);
        };
        return source;
      }
    };
    const set = AudioParam.prototype.setTargetAtTime;
    AudioParam.prototype.setTargetAtTime = function (target, now, timeConstant) {
      if (rates.has(this)) window.mixAudit.rates.push(target);
      else if (timeConstant === .24 || timeConstant === .31) window.mixAudit.fades.push({ target, timeConstant });
      return set.call(this, target, now, timeConstant);
    };
  });
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => {
    const root = document.querySelector('.archive-viewport');
    return root?.dataset.homeIntroStage === 'complete' && root.dataset.chapterCopyPhase === 'idle'
      && root.classList.contains('chapter-settled') && !document.querySelector('#boot-loader');
  }, null, { timeout: 60000 });
  return page;
};

const coords = (page, u, v) => page.locator('.gateway-sequence-preloads img').first().evaluate((image, [u, v]) => {
  const rect = image.getBoundingClientRect();
  const scale = Math.max(rect.width / image.naturalWidth, rect.height / image.naturalHeight);
  const width = image.naturalWidth * scale, height = image.naturalHeight * scale;
  return { x: rect.left + (rect.width - width) / 2 + u * width, y: rect.top + (rect.height - height) / 2 + v * height };
}, [u, v]);
const hover = async (page, u, v) => { const point = await coords(page, u, v); await page.mouse.move(point.x, point.y); };
const cue = (page, kind) => page.waitForFunction(kind => document.querySelector('.archive-viewport').dataset.scenicCue === kind, kind);
const clips = page => page.evaluate(() => window.mixAudit.clips);

try {
  const desktop = await open({ viewport: { width: 1440, height: 900 } });
  const toggle = desktop.getByRole('button', { name: 'Scenic sound' });
  const requests = [];
  desktop.on('request', request => { if (request.url().includes('/audio/home-v1/')) requests.push(request.url()); });
  await hover(desktop, .50, .44);
  assert.equal(await desktop.evaluate(() => window.mixAudit.contexts), 0);
  assert.equal(await desktop.evaluate(() => performance.getEntriesByType('resource').filter(entry => entry.name.includes('/audio/home-v1/')).length), 0);
  assert.equal(requests.length, 0, 'No audio should be fetched before opt-in');
  await toggle.click();
  await toggle.and(desktop.locator('[aria-pressed="true"]')).waitFor();
  await hover(desktop, .079, .675);
  await cue(desktop, 'waterfall');
  const near = Number(await desktop.locator('.archive-viewport').getAttribute('data-scenic-level'));
  await desktop.waitForFunction(() => window.mixAudit.clips.some(clip => clip.loop && Math.abs(clip.duration - 8) < .01));
  await hover(desktop, .812, .625);
  await desktop.waitForFunction(near => {
    const { scenicCue, scenicLevel } = document.querySelector('.archive-viewport').dataset;
    return scenicCue === 'waterfall' && Number(scenicLevel) > .1 && Number(scenicLevel) < near * .7;
  }, near);
  await hover(desktop, .232, .452);
  await cue(desktop, 'mountain');
  await desktop.waitForFunction(() => window.mixAudit.clips.some(clip => Math.abs(clip.duration - 11) < .01));
  assert(await desktop.evaluate(() => window.mixAudit.fades.some(e => e.target === 0 && e.timeConstant === .31)
    && window.mixAudit.fades.some(e => e.target > 0 && e.timeConstant === .24)), 'Scenic voices must crossfade');
  await hover(desktop, .910, .12); await cue(desktop, 'celestial');
  await desktop.waitForFunction(() => window.mixAudit.clips.some(clip => clip.loop && Math.abs(clip.duration - 12) < .01));
  assert(requests.some(url => url.endsWith('/celestial.wav?v=3')), 'Hover must load the new choir');
  const beforeCloud = (await clips(desktop)).length;
  await hover(desktop, .365, .265); await cue(desktop, 'thunder');
  await desktop.waitForFunction(before => window.mixAudit.clips.length > before && window.mixAudit.clips.at(-1).loop, beforeCloud);
  await hover(desktop, .50, .46); await cue(desktop, 'gate');
  await desktop.emulateMedia({ reducedMotion: 'no-preference' });
  const water = await coords(desktop, .50, .87);
  await desktop.mouse.click(water.x, water.y);
  await desktop.waitForFunction(() => Number(document.querySelector('.scenic-discoveries').dataset.discoveries) > 0);
  await desktop.waitForFunction(() => window.mixAudit.clips.some(clip => !clip.loop && Math.abs(clip.duration - 1.65) < .02));
  assert(requests.some(url => url.endsWith('/ripple.wav?v=3')), 'Tap must play the new lake bank');
  await desktop.waitForTimeout(1850);
  await desktop.mouse.click(water.x, water.y);
  await desktop.waitForFunction(() => window.mixAudit.clips.some(clip => !clip.loop && Math.abs(clip.offset - 1.65) < .02));
  const seal = await desktop.locator('.gate-seal-control').boundingBox();
  await desktop.mouse.move(seal.x + seal.width / 2, seal.y + seal.height / 2);
  await desktop.waitForFunction(() => {
    const { rates, clips } = window.mixAudit;
    return clips.some(clip => clip.loop && Math.abs(clip.duration - 5) < .01)
      && rates.length > 4 && Math.max(...rates) - Math.min(...rates) > .1;
  });
  const rising = await desktop.evaluate(() => window.mixAudit.rates);
  for (const kind of ['waterfall', 'mountain', 'thunder', 'stone']) {
    assert(requests.some(url => url.endsWith(`/${kind}.wav?v=4`)), `${kind} must load the refined recording`);
  }
  assert(Math.max(...rising) - Math.min(...rising) > .1, 'Seal texture should track real speed');
  await desktop.mouse.move(10, 180);
  await desktop.waitForFunction(() => document.querySelector('.gate-seal-entry').dataset.sealPhase === 'idle');
  assert.equal(await desktop.locator('.archive-viewport').getAttribute('data-chapter'), 'intro');
  await toggle.click();
  const count = (await clips(desktop)).length;
  await hover(desktop, .50, .46);
  await desktop.waitForTimeout(400);
  assert.equal((await clips(desktop)).length, count, 'Muted input cannot start a new voice');
  assert((await clips(desktop)).every(clip => clip.peak > .001 && clip.peak < .95), 'A rendered audio cue is silent or clipped');
  await desktop.close();

  const phone = await open({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await phone.getByRole('button', { name: 'Scenic sound' }).tap();
  await phone.locator('.scenic-sound-toggle[aria-pressed="true"]').waitFor();
  const falls = await coords(phone, .861, .637);
  await phone.touchscreen.tap(falls.x, falls.y);
  await cue(phone, 'waterfall');
  await phone.waitForFunction(() => window.mixAudit.clips.some(clip => clip.loop && Math.abs(clip.duration - 8) < .01));
  await phone.waitForFunction(() => !document.querySelector('.archive-viewport').dataset.scenicCue);
  assert(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await phone.close();
  assert.deepEqual(errors, []);
  console.log('PASS: opt-in, crossfades, looping choir, alternating lake ripples, speed-linked stone, and touch exploration.');
} finally { await browser.close(); }

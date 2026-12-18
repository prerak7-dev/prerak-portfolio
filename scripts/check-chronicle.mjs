import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';

const require = createRequire(process.env.PLAYWRIGHT_PACKAGE || 'C:/Users/prera/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/package.json');
const { chromium, devices } = require('playwright');
const sharp = require('sharp');
const browser = await chromium.launch({
  executablePath: process.platform === 'win32' ? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe' : undefined,
});
const screenshots = 'tmp/chronicle';
await mkdir(screenshots, { recursive: true });

try {
  for (const [name, viewport, theme] of [
    ['desktop', { viewport: { width: 1440, height: 900 } }, 'default'],
    ['phone', devices['Pixel 7'], 'spring-light'],
    ['landscape', { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true }, 'winter'],
    ['small', { viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true }, 'default'],
  ]) {
    if (process.argv[2] && process.argv[2] !== name) continue;
    const page = await browser.newPage({ ...viewport, reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.text().includes('Shader Error')) errors.push(message.text()); });
    await page.addInitScript(theme => localStorage.setItem('aegis-theme', theme), theme);
    await page.goto(process.env.PREVIEW_URL || 'http://127.0.0.1:4194/prerak-portfolio/', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.querySelector('.chapter-rail')?.dataset.entryPhase === 'complete', null, { timeout: 60000 });
    await page.getByRole('tab', { name: 'Home', exact: true }).waitFor();
    if (name === 'desktop') {
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await page.evaluate(() => {
        window.readerEntries = {};
        function sampleEntry() {
          const viewport = document.querySelector('.archive-viewport');
          const chapter = document.querySelector('.archive-scene.active .chronicle-chapter');
          if (chapter && viewport.dataset.chapterCopyPhase === 'entering' && viewport.dataset.chapterCopyReady) {
            const entry = window.readerEntries[chapter.dataset.chronicle] ??= {};
            const reader = chapter.querySelector('.chronicle-reading');
            const labels = [...chapter.querySelectorAll('[data-chapter-flight-label]')];
            const ready = labels.length ? labels.every(label => label.dataset.satelliteEntryAmount === '1.000')
              : viewport.dataset.chapterCopyProgress === '1.000';
            if (getComputedStyle(reader).visibility === 'hidden') entry.waited = true;
            else if (!ready) entry.early = true;
            else {
              const surfaces = reader.querySelectorAll('.chronicle-lens, [data-position="0"] .chronicle-glass, .chronicle-dot, .chronicle-record-header h3');
              if (surfaces.length >= 5 && [...surfaces].every(el => el.style.maskImage.includes('text-contour-'))) entry.dissolved = true;
              else entry.unmasked = true;
            }
          }
          requestAnimationFrame(sampleEntry);
        }
        sampleEntry();
      });
    }
    const navigate = async title => {
      const tab = page.getByRole('tab', { name: title, exact: true });
      if (name === 'landscape' && !await tab.count()) {
        await page.getByRole('button', { name: 'Next chapters', exact: true }).click();
      }
      await tab.click();
      await page.getByRole('heading', { name: title, exact: true }).waitFor();
      await page.waitForFunction(() => document.querySelector('.archive-viewport.chapter-settled')?.dataset.chapterCopyPhase === 'idle');
      if (name === 'desktop' && ['Experience', 'Education'].includes(title)) {
        const entry = await page.evaluate(key => window.readerEntries[key], title.toLowerCase());
        assert.deepEqual(entry, { waited: true, dissolved: true }, `${title} should reveal its reader after labels settle`);
        assert.equal(await page.locator('.chronicle-reading .chronicle-mist').count(), 0);
        const original = await page.locator('.archive-scene.active .chronicle-label-mist').first()
          .evaluate(el => getComputedStyle(el).backgroundImage);
        await page.getByRole('switch', { name: 'Light appearance' }).click();
        await page.waitForFunction(original => {
          const frozen = document.querySelector('.text-contour-ghosts .chronicle-label-mist');
          const live = document.querySelector('.archive-scene.active .chronicle-label-mist');
          const glass = document.querySelectorAll('.archive-scene.active .chronicle-lens, .archive-scene.active [data-position="0"] .chronicle-glass');
          const outgoing = document.querySelectorAll('.text-contour-ghosts [data-contour-visual="glass"]');
          return frozen && getComputedStyle(frozen).backgroundImage === original &&
            getComputedStyle(live).backgroundImage !== original && live.style.maskImage &&
            glass.length === 3 && outgoing.length === 3 &&
            [...glass, ...outgoing].every(node => node.style.maskImage.includes('text-contour-'));
        }, original);
        await page.waitForFunction(() => !document.querySelector('.archive-viewport').dataset.textDissolving);
      }
    };
    const inView = node => node.evaluate(el => {
      const { left, right, top, bottom } = el.getBoundingClientRect();
      return left >= 0 && top >= 0 && right <= innerWidth && bottom <= innerHeight;
    });

    await navigate('Experience');
    const career = page.locator('#experience-passage');
    const jobs = page.getByRole('list', { name: 'Professional' });
    const leadership = page.getByRole('list', { name: 'Leadership' });
    assert.equal(await jobs.getByRole('button').count(), 2);
    assert.equal(await leadership.getByRole('button').count(), 3);
    assert.doesNotMatch(await page.locator('[data-chronicle="experience"]').innerText(), /Aegis/);
    const globes = page.locator('.chronicle-globe [data-current="true"] canvas[data-globe-painted]');
    await globes.nth(4).waitFor();
    const sample = () => globes.evaluateAll(canvases => canvases.map(canvas => {
      const pixels = canvas.getContext('2d').getImageData(64, 64, 64, 64).data;
      return pixels.reduce((sum, value, index) => index % 4 === 3 ? sum : sum + value, 0);
    }));
    const first = await sample();
    assert(first.length === 5 && first.every(value => value > 0));
    await page.screenshot({ path: `${screenshots}/${name}-experience.png` });
    if (name === 'desktop') {
      await page.waitForTimeout(400);
      assert((await sample()).every((value, i) => value !== first[i]));
    }
    const ratio = await jobs.locator('.chronicle-globe').evaluateAll(([other, eagle]) =>
      eagle.getBoundingClientRect().width / other.getBoundingClientRect().width);
    assert(Math.abs(ratio - 1.25 * (await career.isVisible() ? 1.13 : 1)) < .03);
    const upper = await jobs.boundingBox();
    const lower = await leadership.boundingBox();
    assert(upper.x > lower.x && upper.y + upper.height < lower.y);
    for (const button of await page.locator('.chronicle-marker').all()) {
      assert(await inView(button));
      await button.click({ trial: true });
    }
    const back = career.getByRole('button', { name: 'Back to roles' });
    const dismiss = async () => {
      if (await back.isVisible()) {
        await back.click();
        await leadership.waitFor();
      }
    };
    if (!await career.isVisible()) await jobs.getByRole('button', { name: /Americaneagle/ }).click();
    assert(await inView(career));
    await career.getByRole('heading', { name: 'Web Application Developer' }).waitFor();
    await page.screenshot({ path: `${screenshots}/${name}-professional.png` });
    const next = career.getByRole('button', { name: 'Next passage' });
    assert.equal(await career.locator('.chronicle-dots button').count(), 6);
    await next.click();
    const photo = career.getByRole('button', { name: 'View photo: EOS One: Kudos Coin' });
    await photo.waitFor();
    await page.waitForFunction(() => getComputedStyle(document.querySelector('#experience-passage .chronicle-passage[data-position="0"]')).transform === 'none');
    await page.screenshot({ path: `${screenshots}/${name}-recognition.png` });
    await photo.click();
    const viewer = page.getByRole('dialog', { name: 'EOS One: Kudos Coin' });
    const image = viewer.getByRole('img');
    await image.evaluate(img => img.decode());
    assert(await inView(image));
    await page.screenshot({ path: `${screenshots}/${name}-coin.png` });
    if (name === 'desktop') await page.keyboard.press('Escape');
    else await viewer.getByRole('button', { name: 'Close photo' }).click();
    await viewer.waitFor({ state: 'hidden' });
    await photo.waitFor();
    await career.getByRole('button', { name: 'Previous passage' }).click();
    await career.getByRole('heading', { name: 'Technical delivery' }).waitFor();
    await dismiss();
    for (const [title, content] of [
      ['President- St. Xaviers Sports Club', ['St Xaviers Sports Club', 'Kathmandu, Nepal', '2014 - 2016']],
      ['Peer Facilitator & Orientation Leader', ['Ramapo College of New Jersey', '2019 - 2021']],
      ['Founding Chapter President - Sigma Alpha Pi Chapter at Ramapo College', ['The National Society of Leadership and Success, Sigma Alpha Pi', 'Ramapo College of New Jersey', '2019 - 2021']],
    ]) {
      await leadership.getByRole('button', { name: title, exact: false }).first().click();
      await career.getByRole('heading', { name: title, exact: true }).waitFor();
      const panel = career.locator('.chronicle-record-header .chronicle-glass');
      await panel.waitFor();
      assert(await inView(panel), 'Leadership details must fit on the glass pane');
      for (const text of content) assert((await career.textContent()).includes(text));
      assert(!await next.isVisible());
      if (title.includes('Founding')) {
        await page.waitForTimeout(1000);
        await page.screenshot({ path: `${screenshots}/${name}-leadership.png` });
      }
      await dismiss();
    }
    await jobs.getByRole('button', { name: /Ramapo/ }).click();
    await career.getByRole('heading', { name: 'Student Data Analyst' }).waitFor();
    assert.equal(await career.locator('.chronicle-dots button').count(), 3);
    await dismiss();

    await navigate('Education');
    const degree = page.locator('#education-passage');
    const moon = page.getByRole('button', { name: /Ramapo College.*June 2021/ });
    await degree.getByRole('heading', { name: 'Bachelor of Science in Computer Science' }).waitFor();
    assert(await inView(degree));
    assert(await inView(moon));
    assert.equal(await degree.locator('.chronicle-dots button').count(), 3);
    await page.screenshot({ path: `${screenshots}/${name}-education.png` });
    if (name === 'desktop' || name === 'phone') {
      if (name === 'phone') await page.emulateMedia({ reducedMotion: 'no-preference' });
      await page.waitForFunction(() => document.querySelector('canvas[data-actor-scenes="3"][data-actor-state="looping"]'));
      const ring = await moon.locator('.chronicle-degree-ring').boundingBox();
      const size = Math.floor(ring.width * .38);
      const clip = { x: Math.round(ring.x + (ring.width - size) / 2),
        y: Math.round(ring.y + (ring.height - size) / 2), width: size, height: size };
      const sampleMoon = async () => sharp(await page.screenshot({ clip })).greyscale().raw().toBuffer();
      const a = await sampleMoon();
      await page.waitForTimeout(850);
      const b = await sampleMoon();
      assert(a.some(value => value > 0) && a.some((value, i) => Math.abs(value - b[i]) > 3), 'Moon surface should move');
    }
    await degree.getByRole('button', { name: 'Peer mentorship' }).click();
    await degree.getByRole('heading', { name: 'Peer mentorship' }).waitFor();
    await degree.locator('.chronicle-carousel').press('ArrowLeft');
    await degree.getByRole('heading', { name: 'Campus leadership' }).waitFor();
    await moon.click();
    await degree.waitFor({ state: 'hidden' });
    await moon.click();
    await degree.getByRole('heading', { name: 'Bachelor of Science in Computer Science' }).waitFor();

    if (name === 'desktop') {
      await navigate('Portfolio Projects');
      const telemetry = page.getByRole('button', { name: 'Aegis Telemetry Analytics Tool' });
      await telemetry.hover();
      assert.equal(await telemetry.locator('.case-project-name').evaluate(node => getComputedStyle(node).textDecorationLine), 'none');
    }
    assert.deepEqual(errors, []);
    console.log(`${name}: career switches, degree marker, and reading controls pass`);
    await page.close();
  }
} finally {
  await browser.close();
}

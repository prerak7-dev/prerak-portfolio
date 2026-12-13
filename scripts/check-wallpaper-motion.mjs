import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { GATE_WALLPAPER_DEPTH, HOME_TRAVELLER_DEPTH, wallpaperReveal } from '../src/utils/wallpaperMotion.js';
import { getWallpaperLayers } from '../src/data/wallpaperLayers.js';
import { MERIDIAN_ECLIPSE_DEPTH, MERIDIAN_ECLIPSE_RISE, meridianGatePoint } from '../src/data/meridianHome.js';
import { gateSealLandmark } from '../src/utils/gateSealMotion.js';
import { getPaintedSubjects } from '../src/data/paintedSubjects.js';

const require = createRequire(process.env.PLAYWRIGHT_PACKAGE || 'C:/Users/prera/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/package.json');
const { chromium, devices } = require('playwright');
const sharp = require('sharp');
const output = 'tmp/wallpaper-motion';
const landscapesOnly = process.argv.includes('--landscapes-only');
const liveMotion = process.argv.includes('--live-motion');
const checkGlobe = process.argv.includes('--globe');
const checkTurntable = process.argv.includes('--turntable');
const checkLightTurntable = process.argv.includes('--light-turntable');
const chapters = process.argv.find(value => value.startsWith('--chapters='))?.slice(11).split(',');
await mkdir(output, { recursive: true });
const server = await chromium.launchServer({
  executablePath: process.platform === 'win32' ? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe' : undefined,
});
const browser = await chromium.connect(server.wsEndpoint());
const selector = '.cinematic-environment > .cinematic-contour-dissolve';

async function checkRearPlate(portrait) {
  const layout = portrait ? '/portrait' : '';
  const source = `/cinematic/painted-v1/default/dark${layout}/home-meridian.webp`;
  const { backing, matte, sceneMatte } = getWallpaperLayers(source);
  const { data, info } = await sharp(`public/${backing}`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const foreground = await sharp(`public${source}`).ensureAlpha().raw().toBuffer();
  const shore = await sharp(`public/${matte}`).ensureAlpha().raw().toBuffer();
  const scene = await sharp(`public/${sceneMatte}`).ensureAlpha().raw().toBuffer();
  const pixel = (x, y) => (Math.floor(y * info.height) * info.width + Math.floor(x * info.width)) * 4;
  const landmark = gateSealLandmark(portrait);
  const seal = pixel(landmark.x, landmark.y);
  const edges = portrait ? [[.321, .544], [.722, .549], [.172, .716]] : [[.373, .366], [.620, .365], [.140, .774]];
  for (const [x, y] of edges) {
    const i = pixel(x, y);
    const clear = [scene[i], scene[i + 1], shore[i], shore[i + 1], shore[i + 2]]
      .reduce((transmission, alpha) => transmission * (1 - alpha / 255), 1);
    assert.equal(data[i + 3], Math.round(128 + (1 - clear) * 127), 'Restoration uses the same coverage as the moving edges');
  }
  assert(data[seal + 3] >= 250, 'The original gate position must be fully restored in the dark rear plate');
  const difference = [0, 1, 2].reduce((sum, c) => sum + Math.abs(data[seal + c] - foreground[seal + c]), 0);
  assert(difference > 80, 'The restored plate must contain scenery, not the original seal or its shadow');
  assert.equal(data[pixel(.30, .03) + 3], 128, 'Keep unoccluded night sky outside the restoration');
}

async function checkPoseContinuity(page, label) {
  const capture = await page.evaluate(() => new Promise(resolve => {
    window.captureWallpaper = resolve;
    window.captureWallpaperProbe = true;
  }));
  const read = data => sharp(Buffer.from(data.split(',')[1], 'base64')).ensureAlpha().raw().toBuffer();
  const [base, neutral, moved] = await Promise.all([read(capture.base), read(capture.neutral), read(capture.probe)]);
  let total = 0, high = 0;
  for (let i = 0; i < base.length; i += 4) {
    const a = neutral[i + 3] / 255, b = moved[i + 3] / 255;
    let difference = 0;
    for (let c = 0; c < 3; c++) difference += Math.abs(neutral[i + c] * a + base[i + c] * (1 - a)
      - moved[i + c] * b - base[i + c] * (1 - b));
    total += difference;
    if (difference > 75) high++;
  }
  const average = total / (base.length * .75);
  const highShare = high / (base.length / 4);
  console.log(`${label}: 0.85px pose changes mean RGB by ${average.toFixed(2)} / 255; ${(highShare * 100).toFixed(2)}% high-change pixels`);
  assert(average < 2 && highShare < .006, 'Subpixel parallax must not repaint a visible portion of the original composition');
}

async function checkAxialRotation(page, label) {
  const { neutral, axial, projection, viewport, moon, rise } = await page.evaluate(() => new Promise(resolve => {
    window.captureWallpaper = resolve;
    window.captureAxialTurn = true;
  }));
  const read = data => sharp(Buffer.from(data.split(',')[1], 'base64')).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const [{ data: a, info: { width, height } }, { data: b }] = await Promise.all([read(neutral), read(axial)]);
  const [left, top, paintingWidth, paintingHeight] = projection;
  const [cx, cy, rx, ry] = moon;
  let surface = 0, sky = 0, surfacePixels = 0, skyPixels = 0;
  for (let j = 0; j < height; j += 2) for (let i = 0; i < width; i += 2) {
    const x = ((i / width * viewport[0] - left) / paintingWidth - cx) / rx;
    const y = ((j / height * viewport[1] - top) / paintingHeight - cy - MERIDIAN_ECLIPSE_RISE * (1 - rise)) / ry;
    const radius = Math.hypot(x, y), p = (j * width + i) * 4;
    const delta = (Math.abs(a[p] - b[p]) + Math.abs(a[p + 1] - b[p + 1]) + Math.abs(a[p + 2] - b[p + 2])) / 3;
    if (radius < .73 && y < .4 && a[p + 3] > 250) { surface += delta; surfacePixels++; }
    if (radius > 1.025 && radius < 1.12 && y < .35) { sky += delta; skyPixels++; }
  }
  assert(surfacePixels > 500 && skyPixels > 100, `${label}: both the surface and atmosphere must be visible`);
  assert(surface / surfacePixels > 1.4 && sky / skyPixels < .18, `${label}: material must turn independently of the fixed atmosphere`);
  console.log(`${label}: axial turn changed surface ${ (surface / surfacePixels).toFixed(2) } / 255; atmosphere ${ (sky / skyPixels).toFixed(2) } / 255`);
}

async function captureTurntable(page, label) {
  const { turntable } = await page.evaluate(() => new Promise(resolve => {
    window.captureWallpaper = resolve;
    window.captureTurntable = true;
  }));
  const read = data => Buffer.from(data.split(',')[1], 'base64');
  const [start, end] = await Promise.all([turntable[0], turntable.at(-1)].map(data => sharp(read(data)).raw().toBuffer()));
  const error = start.reduce((sum, value, i) => sum + Math.abs(value - end[i]), 0) / start.length;
  assert(error < .1, `${label}: the full rotation did not close cleanly (${error.toFixed(3)})`);
  const tiles = await Promise.all(turntable.slice(0, -1).map(async (frame, i) => ({
    input: await sharp(read(frame)).resize(320, 200).png().toBuffer(),
    left: (i % 4) * 320, top: Math.floor(i / 4) * 200,
  })));
  await sharp({ create: { width: 1280, height: 400, channels: 3, background: '#121214' } })
    .composite(tiles).jpeg({ quality: 92 }).toFile(`${output}/${label}-turntable.jpg`);
  console.log(`${label}: full rotation closed with ${error.toFixed(3)} / 255 mean RGB error`);
}

async function checkCoresSolarPixels(pose, portrait) {
  const read = data => sharp(Buffer.from(data.split(',')[1], 'base64')).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const [{ data: a, info: { width, height } }, { data: b }] = await Promise.all([read(pose.active), read(pose.turned)]);
  const [left, top, w, h] = pose.projection;
  const [screenW, screenH] = pose.viewport;
  for (const { region: [cx, cy, rx, ry], name } of getPaintedSubjects(1, portrait).slice(0, 3)) {
    let sum = 0, count = 0;
    for (let y = -.58; y < .12; y += .052) for (let x = -.54; x < .54; x += .044) {
      if (x * x + y * y > .42) continue;
      const px = Math.round((left + (cx + x * rx) * w) * width / screenW);
      const py = Math.round((top + (cy + y * ry) * h) * height / screenH);
      if (px < 0 || px >= width || py < 0 || py >= height) continue;
      const i = (py * width + px) * 4;
      if (a[i + 3] < 190 || b[i + 3] < 190) continue;
      sum += (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2])) / 3;
      count++;
    }
    assert(count > 50 && sum / count > 1, `${name}: the actual sun face must change (${(sum / count).toFixed(2)})`);
    console.log(`${name}: ${ (sum / count).toFixed(2) } / 255 change in the face, at fixed viewpoint`);
  }
}

try {
  if (process.argv[2] && !process.argv[2].startsWith('--')) {
    const reference = await browser.newPage({ viewport: { width: 720, height: 570 } });
    await reference.goto(pathToFileURL(process.argv[2]).href);
    const video = reference.locator('video');
    await reference.waitForFunction(() => document.querySelector('video')?.readyState >= 2);
    const duration = await video.evaluate(node => { node.pause(); return node.duration; });
    for (const fraction of [.15, .45, .75]) {
      await video.evaluate((node, time) => new Promise(resolve => {
        node.addEventListener('seeked', resolve, { once: true });
        node.currentTime = time;
      }), duration * fraction);
      await video.screenshot({ path: `${output}/reference-${fraction}.png` });
    }
    await reference.close();
  }

  for (const [label, options] of [
    ['desktop', { viewport: { width: 1280, height: 800 } }],
    ['mobile', devices['Pixel 7']],
  ]) {
    if (label === 'mobile' && process.argv.includes('--desktop-only')) continue;
    if (label === 'desktop' && process.argv.includes('--mobile-only')) continue;
    await checkRearPlate(label === 'mobile');
    const page = await browser.newPage({ ...options, reducedMotion: liveMotion ? 'no-preference' : 'reduce' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (/THREE.*(?:Shader|Error)/i.test(message.text())) {
        errors.push(message.text());
        console.error(message.text());
      }
    });
    await page.addInitScript(selector => {
      localStorage.setItem('aegis-theme', 'default-light');
      const getContext = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        const gl = getContext.call(this, type, ...args);
        if (!gl || !type.startsWith('webgl') || !this.matches(selector) || gl.wallpaperProbe) return gl;
        gl.wallpaperProbe = true;
        const draw = gl.drawElements.bind(gl);
        gl.drawElements = (...params) => {
          draw(...params);
          const program = gl.getParameter(gl.CURRENT_PROGRAM);
          const loc = gl.getUniformLocation(program, 'uWallpaperOffset');
          if (!loc) return;
          window.wallpaperOffset = Array.from(gl.getUniform(program, loc));
          window.wallpaperLayers = gl.getUniform(program, gl.getUniformLocation(program, 'uOutgoingLayers'));
          window.wallpaperTerrain = gl.getUniform(program, gl.getUniformLocation(program, 'uOutgoingTerrain'));
          window.wallpaperPaperDelta = gl.getUniform(program, gl.getUniformLocation(program, 'uOutgoingPaperDelta'));
          window.wallpaperMoon = Array.from(gl.getUniform(program, gl.getUniformLocation(program, 'uOutgoingWallpaperMoon')));
          if (window.captureWallpaper) {
            const active = this.toDataURL();
            const [x, y] = window.wallpaperOffset;
            const gateEntry = document.querySelector('.gate-seal-entry');
            const gate = gateEntry ? {
              offset: [x, y], strength: window.wallpaperLayers,
              transform: getComputedStyle(gateEntry).translate.split(' ').map(Number.parseFloat),
            } : null;
            const projection = Array.from(gl.getUniform(program, gl.getUniformLocation(program, 'uProjection')));
            const viewport = Array.from(gl.getUniform(program, gl.getUniformLocation(program, 'uViewport')));
            const readAnchor = (name, prefix) => {
              const style = getComputedStyle(document.querySelector(`[data-home-scene-anchor="${name}"]`));
              return ['x', 'y'].map(axis => parseFloat(style.getPropertyValue(`--${prefix}-${axis}`)));
            };
            const anchors = gate ? {
              eclipse: readAnchor('eclipse', 'eclipse-depth'), traveller: readAnchor('traveller', 'traveller-depth'),
              rise: gl.getUniform(program, gl.getUniformLocation(program, 'uOutgoingEclipseRise')),
            } : null;
            gl.uniform2f(loc, 0, 0);
            gl.clear(gl.COLOR_BUFFER_BIT);
            draw(...params);
            const neutral = this.toDataURL();
            let probe, base;
            if (window.captureWallpaperProbe) {
              gl.uniform2f(loc, .85, 0);
              gl.clear(gl.COLOR_BUFFER_BIT);
              draw(...params);
              probe = this.toDataURL();
              const reference = document.querySelector('.gateway-sequence-preloads img[data-frame-index="0"]');
              const plate = document.createElement('canvas');
              plate.width = this.width;
              plate.height = this.height;
              const ctx = plate.getContext('2d');
              ctx.scale(plate.width / viewport[0], plate.height / viewport[1]);
              ctx.drawImage(reference, ...projection);
              base = plate.toDataURL();
              delete window.captureWallpaperProbe;
            }
            let axial;
            if (window.captureAxialTurn) {
              const angle = gl.getUniformLocation(program, 'uEclipseTurn');
              const turn = gl.getUniform(program, angle);
              gl.uniform1f(angle, turn + .68);
              gl.clear(gl.COLOR_BUFFER_BIT);
              draw(...params);
              axial = this.toDataURL();
              gl.uniform1f(angle, turn);
              delete window.captureAxialTurn;
            }
            let turntable;
            if (window.captureTurntable) {
              const angle = gl.getUniformLocation(program, 'uEclipseTurn');
              const currentTurn = gl.getUniform(program, angle);
              turntable = Array.from({ length: 9 }, (_, i) => {
                gl.uniform1f(angle, i * Math.PI / 4);
                gl.clear(gl.COLOR_BUFFER_BIT);
                draw(...params);
                return this.toDataURL();
              });
              gl.uniform1f(angle, currentTurn);
              delete window.captureTurntable;
            }
            gl.uniform2f(loc, x, y);
            gl.clear(gl.COLOR_BUFFER_BIT);
            draw(...params);
            let turned;
            if (window.captureActorTurn) {
              const clock = gl.getUniformLocation(program, 'uActorTime');
              const time = gl.getUniform(program, clock);
              gl.uniform1f(clock, time + 10.5);
              gl.clear(gl.COLOR_BUFFER_BIT);
              draw(...params);
              turned = this.toDataURL();
              gl.uniform1f(clock, time);
              gl.clear(gl.COLOR_BUFFER_BIT);
              draw(...params);
              delete window.captureActorTurn;
            }
            window.captureWallpaper({ active, neutral, projection, viewport, probe, base, turned, gate, anchors, axial, turntable,
              moon: window.wallpaperMoon, rise: anchors?.rise });
            delete window.captureWallpaper;
          }
        };
        return gl;
      };
    }, selector);
    await page.goto(process.env.PREVIEW_URL || 'http://127.0.0.1:4187/prerak-portfolio/', {
      waitUntil: 'domcontentloaded', timeout: 60000,
    });
    await page.waitForFunction(() => document.querySelector('.chapter-rail')?.dataset.entryPhase === 'complete', null, { timeout: 60000 });
    assert.equal(await page.locator('.home-composition a[download]').count(), 0, 'Home has no separate resume button');
    assert.equal(await page.getByRole('link', { name: 'Resume', exact: true }).first().isVisible(), true, 'The header resume link remains');
    if (!liveMotion) {
      assert.equal(await page.evaluate(() => window.wallpaperOffset), undefined, 'Reduced motion should not render wallpaper frames');
      await page.emulateMedia({ reducedMotion: 'no-preference' });
    }
    await page.waitForFunction(selector => document.querySelector(selector)?.dataset.actorState === 'looping', selector);
    await page.waitForFunction(() => window.wallpaperLayers > .99 && window.wallpaperTerrain === 1);
    assert.deepEqual(await page.locator('.scenic-discovery').evaluateAll(nodes => nodes.map(node => node.getAttribute('aria-label'))),
      ['Stir the water'], 'Only the deliberate water interaction remains');

    if (process.argv.includes('--continuity')) {
      const ready = async () => {
        await page.waitForFunction(selector => document.querySelector(selector)?.dataset.dissolveSource === 'theme', selector);
        await page.waitForFunction(selector => document.querySelector(selector)?.dataset.actorState === 'looping'
          && !document.querySelector(selector)?.dataset.dissolveSource, selector);
        await page.waitForFunction(() => window.wallpaperLayers > .99);
      };
      const appearance = page.getByRole('switch', { name: 'Light appearance' });
      for (const [index, season] of ['Monochrome', 'Fall', 'Spring', 'Winter'].entries()) {
        if (index > 0) {
          await page.getByRole('button', { name: season, exact: true }).click();
          await ready();
        }
        for (let visit = 0; visit < 2; visit++) {
          if (visit) { await appearance.click(); await ready(); }
          const mode = await appearance.getAttribute('aria-checked') === 'true' ? 'light' : 'dark';
          await checkPoseContinuity(page, `${label} ${season} ${mode}`);
          if (checkGlobe) await checkAxialRotation(page, `${label} ${season} ${mode}`);
          if (checkTurntable && mode === (checkLightTurntable ? 'light' : 'dark')) {
            await captureTurntable(page, `${label}-${season.toLowerCase()}-${mode}`);
          }
          if (process.argv.includes('--snapshots')) {
            await page.screenshot({ path: `${output}/${label}-${season.toLowerCase()}-${mode}.png` });
          }
        }
      }
      assert.deepEqual(errors, []);
      await page.close();
      continue;
    }

    if (checkGlobe) await checkAxialRotation(page, label);

    if (label === 'desktop') await page.mouse.move(1140, 620);
    else await page.evaluate(() => {
      window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { beta: 50, gamma: 1 }));
      window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { beta: 60, gamma: 18 }));
    });
    await page.waitForFunction(() => window.wallpaperOffset?.[0] > 8 && window.wallpaperLayers > .99 && window.wallpaperTerrain === 1);
    const result = await page.evaluate(() => new Promise(resolve => { window.captureWallpaper = resolve; }));
    const pixels = data => sharp(Buffer.from(data.split(',')[1], 'base64')).ensureAlpha().raw().toBuffer();
    const [active, neutral] = await Promise.all([pixels(result.active), pixels(result.neutral)]);
    const affected = { left: 0, right: 0 };
    const { width, height } = await sharp(Buffer.from(result.active.split(',')[1], 'base64')).metadata();
    let opaque = 0;
    for (let i = 3; i < active.length; i += 4) {
      if (active[i] < 240 || neutral[i] < 240) continue;
      opaque++;
      if (Math.abs(active[i - 3] - neutral[i - 3]) + Math.abs(active[i - 2] - neutral[i - 2]) + Math.abs(active[i - 1] - neutral[i - 1]) < 12) continue;
      affected[(i >> 2) % width < width / 2 ? 'left' : 'right']++;
    }
    assert(opaque > width * height * .95, 'Home stays on one opaque raster while moving and at rest');
    assert(affected.left > 100 && affected.right > 100, JSON.stringify(affected));
    if (!landscapesOnly && !chapters) {
      const [left, top, spanX, spanY] = result.projection;
      const [viewWidth, viewHeight] = result.viewport;
      const portrait = label === 'mobile';
      const [anchorX, anchorY] = meridianGatePoint(portrait ? .516 : .50, portrait ? .75 : .77, portrait);
      const gateX = Math.round(width * (left + spanX * anchorX) / viewWidth);
      const gateY = Math.round(height * (top + spanY * anchorY) / viewHeight);
      const gatePosition = result.gate;
      assert(gatePosition.transform[0] > 3, 'The gate must visibly travel at its own depth');
      gatePosition.transform.forEach((value, axis) => {
        assert(Math.abs(value - gatePosition.offset[axis] * gatePosition.strength * GATE_WALLPAPER_DEPTH) < .05,
          'Gate hit target and rendered plane must share their offset');
      });
      const travel = gatePosition.strength * wallpaperReveal(Math.hypot(...gatePosition.offset) * gatePosition.strength);
      for (const axis of [0, 1]) {
        const delta = gatePosition.offset[axis] * travel;
        const rise = axis === 1 ? spanY * MERIDIAN_ECLIPSE_RISE * (1 - result.anchors.rise) : 0;
        assert(Math.abs(result.anchors.eclipse[axis] - (delta * MERIDIAN_ECLIPSE_DEPTH + rise)) < .01,
          'The heading must follow the exact painted eclipse position, including its rise');
        assert(Math.abs(result.anchors.traveller[axis] - delta * HOME_TRAVELLER_DEPTH) < .01,
          'The motto must move at the traveller cliff depth');
      }
      const gateDx = Math.round(gatePosition.transform[0] * width / viewWidth);
      const gateDy = Math.round(gatePosition.transform[1] * height / viewHeight);
      for (const y of [gateY - 15, gateY + 15]) {
        const i = ((y + gateDy) * width + gateX + gateDx) * 4;
        assert(active[i + 3] > 240, 'The moving gate plate must span both sides of the former seam');
      }
    }
    await page.screenshot({ path: `${output}/${label}.png` });
    if (label === 'desktop') {
      await page.mouse.move(100, 230);
      await page.waitForFunction(() => window.wallpaperOffset?.[0] < -18);
      await page.screenshot({ path: `${output}/${label}-opposite.png` });
    }

    await page.getByRole('switch', { name: 'Light appearance' }).click();
    await page.waitForFunction(selector => document.querySelector(selector)?.dataset.dissolveSource, selector);
    await page.waitForFunction(selector => document.querySelector(selector)?.dataset.actorState === 'looping' && !document.querySelector(selector)?.dataset.dissolveSource, selector);
    if (label === 'desktop') await page.mouse.move(1140, 620);
    if (label === 'mobile') await page.evaluate(() => {
      window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { beta: 50, gamma: 1 }));
      window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { beta: 60, gamma: 18 }));
    });
    await page.waitForFunction(() => window.wallpaperOffset?.[0] > 8 && window.wallpaperLayers > .99);
    await page.screenshot({ path: `${output}/${label}-dark.png` });
    if (label === 'desktop') {
      await page.mouse.move(100, 230);
      await page.waitForFunction(() => window.wallpaperOffset?.[0] < -18);
      await page.screenshot({ path: `${output}/desktop-dark-opposite.png` });
    }
    await page.waitForFunction(() => window.wallpaperOffset?.every(value => value === 0));
    const restored = await page.evaluate(() => new Promise(resolve => { window.captureWallpaper = resolve; }));
    assert.equal(restored.active, restored.neutral, 'At rest the renderer must return to the registered composition');
    if (label === 'desktop') {
      await page.evaluate(() => window.dispatchEvent(new Event('blur')));
      const still = await page.evaluate(() => new Promise(resolve => { window.captureWallpaper = resolve; }));
      const dimensions = await sharp(Buffer.from(still.active.split(',')[1], 'base64')).metadata();
      assert(dimensions.width === width && dimensions.height === height, 'Losing focus must not lower the render resolution');
      const rgba = await pixels(still.active);
      assert(rgba[(Math.floor(height / 2) * width + Math.floor(width / 2)) * 4 + 3] > 250,
        'Losing focus must not swap the rendered scene for the fallback image');
    }
    if (process.argv.includes('--home-only')) {
      assert.deepEqual(errors, []);
      await page.close();
      console.log(`${label}: Home pixels, scene-anchored typography and theme dissolve passed`);
      continue;
    }
    const lightSeasons = process.argv.includes('--light-seasons');
    if (lightSeasons) {
      await page.getByRole('switch', { name: 'Light appearance' }).click();
      await page.waitForFunction(selector => document.querySelector(selector)?.dataset.dissolveSource === 'theme', selector);
      await page.waitForFunction(selector => document.querySelector(selector)?.dataset.actorState === 'looping'
        && !document.querySelector(selector)?.dataset.dissolveSource, selector);
    }
    if (lightSeasons || process.argv.includes('--dark-seasons')) {
      const mode = lightSeasons ? 'light' : 'dark';
      for (const season of ['Fall', 'Spring', 'Winter']) {
        await page.getByRole('button', { name: season, exact: true }).click();
        await page.waitForFunction(selector => document.querySelector(selector)?.dataset.dissolveSource === 'theme', selector);
        await page.waitForFunction(selector => document.querySelector(selector)?.dataset.actorState === 'looping'
          && !document.querySelector(selector)?.dataset.dissolveSource, selector);
        await page.waitForFunction(() => window.wallpaperLayers > .99 && window.wallpaperTerrain === 1);
        if (label === 'desktop') await page.mouse.move(1125, 635);
        else await page.evaluate(() => {
          window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { beta: 50, gamma: 1 }));
          window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { beta: 60, gamma: 18 }));
        });
        await page.waitForFunction(() => window.wallpaperOffset?.[0] > 8);
        await page.screenshot({ path: `${output}/${label}-${season.toLowerCase()}-${mode}.png` });
        if (label === 'desktop') await page.mouse.move(100, 230);
        else await page.evaluate(() => window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { beta: 42, gamma: -16 })));
        await page.waitForFunction(() => window.wallpaperOffset?.[0] < -8);
        await page.screenshot({ path: `${output}/${label}-${season.toLowerCase()}-${mode}-opposite.png` });
        await page.waitForFunction(() => window.wallpaperOffset?.every(value => value === 0));
      }
    }
    if (!lightSeasons && process.argv.includes('--light-chapters')) {
      await page.getByRole('switch', { name: 'Light appearance' }).click();
      await page.waitForFunction(selector => document.querySelector(selector)?.dataset.dissolveSource === 'theme', selector);
      await page.waitForFunction(selector => document.querySelector(selector)?.dataset.actorState === 'looping'
        && !document.querySelector(selector)?.dataset.dissolveSource, selector);
    }
    for (const [chapter, scene] of [['Cores', 1], ['Portfolio Projects', 2], ['Experience', 3], ['Education', 3], ['Field Notes', 4], ['Contact', 5]]) {
      if (process.argv.includes('--chronology-only') && scene !== 3) continue;
      if (landscapesOnly && scene < 4) continue;
      const name = chapter.toLowerCase().replaceAll(' ', '-');
      if (chapters && !chapters.includes(name)) continue;
      await page.getByRole('tab', { name: chapter, exact: true }).click();
      await page.waitForFunction(({ selector, scene, name }) => {
        const canvas = document.querySelector(selector);
        const button = [...document.querySelectorAll('[role="tab"]')].find(node => node.getAttribute('aria-label')?.toLowerCase().replaceAll(' ', '-') === name);
        return canvas?.dataset.actorScenes === String(scene) && !canvas.dataset.dissolveSource
          && canvas.dataset.actorState === 'looping' && (!button || button.getAttribute('aria-selected') === 'true');
      }, { selector, scene, name });
      await page.waitForFunction(({ delta, terrain }) => window.wallpaperLayers > .99
        && window.wallpaperPaperDelta === delta && window.wallpaperTerrain === terrain,
      { delta: Number(scene !== 2), terrain: scene === 5 ? 2 : 0 });
      if (scene === 3) await page.waitForFunction(() => window.wallpaperMoon?.[2] > 0);
      if (label === 'desktop') await page.mouse.move(1120, 330);
      else await page.evaluate(() => {
        window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { beta: 50, gamma: 1 }));
        window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { beta: 60, gamma: 18 }));
      });
      await page.waitForFunction(() => window.wallpaperOffset?.[0] > 8);
      const pose = await page.evaluate(turn => new Promise(resolve => {
        window.captureWallpaper = resolve;
        window.captureActorTurn = turn;
      }), scene === 1 || scene === 3);
      assert.notEqual(pose.active, pose.neutral, `${chapter} must respond to wallpaper movement`);
      if (scene === 1) await checkCoresSolarPixels(pose, label === 'mobile');
      await page.screenshot({ path: `${output}/${label}-${name}.png` });
      if (scene === 3) {
        const [paint, turned] = await Promise.all([pixels(pose.active), pixels(pose.turned)]);
        assert.notDeepEqual(paint, turned, 'Registered celestial paint must keep animating at a fixed offset');
        const lowerHeight = Math.min(height - 1, Math.floor(.94 * height));
        const lowerOffset = lowerHeight * width * 4;
        assert.deepEqual(paint.subarray(lowerOffset), turned.subarray(lowerOffset), 'Foreground must not shimmer as the celestial subjects rotate');
      }
      if (label === 'desktop') await page.mouse.move(110, 580);
      else await page.evaluate(() => window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { beta: 42, gamma: -16 })));
      await page.waitForFunction(() => window.wallpaperOffset?.[0] < -8);
      await page.screenshot({ path: `${output}/${label}-${name}-opposite.png` });
      await page.waitForFunction(() => window.wallpaperOffset?.every(value => value === 0));
      const rest = await page.evaluate(() => new Promise(resolve => { window.captureWallpaper = resolve; }));
      assert.equal(rest.active, rest.neutral, `${chapter} must return to the original composition at rest`);
    }
    assert.deepEqual(errors, []);
    await page.close();
    console.log(`${label}: wallpaper pixels, reduced motion, theme dissolve and chapter dissolve passed`);
  }
} finally {
  await browser.close();
  await server.close();
}

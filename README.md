# Prerak Pandey — Portfolio

Interactive single-page Vite/React portfolio for backend, full-stack, online-services, and game-technology applications.

The chapters share original and openly licensed audio. See the [soundscape credits](public/audio/home-v1/CREDITS.md) for sources and licenses.

After sound is enabled, each chapter loads its own movement from `public/audio/constellations`. The first six movements come from one original suite generated with Sound, with *Celestial Passage* as the Contact finale. Each MP3 packs eight equal, synchronized strips extracted from the stereo mix (not isolated studio tracks). Play them in parallel, never sequentially. The satellite assignments and mix are in [celestialScore.js](src/utils/celestialScore.js).

## Recommended environment

Use Node.js 20 LTS.

```powershell
node -v
npm -v
```

Recommended:

- Node: 20.x LTS
- npm: 10.x

## Run locally

```powershell
npm ci
npm run dev
```

Open the Vite URL printed in the terminal, usually:

```text
http://127.0.0.1:5173/prerak-portfolio/
```

## Editing the chapters

Start in `src/data/`. These are the sources used by the current scenes:

| Content | File |
| --- | --- |
| Navigation labels, chapter order, lore and painting assignments | [chapters.js](src/data/chapters.js) |
| Profile, contact links and project copy | [portfolioData.js](src/data/portfolioData.js) |
| Project architecture sections and theme names | [spatialPortfolioData.js](src/data/spatialPortfolioData.js) |
| Three suns and five secondary readings | [coreReadings.js](src/data/coreReadings.js) |
| Education, professional and leadership cards | [chronicleRecords.js](src/data/chronicleRecords.js) |
| Hobbies, captions and image descriptions | [hobbies.js](src/data/hobbies.js) |
| Acoustic regions, landmark cues, orchestral mix | [homeSoundscape.js](src/data/homeSoundscape.js), [chapterSoundscape.js](src/data/chapterSoundscape.js), [celestialScore.js](src/utils/celestialScore.js) |

Keep chapter IDs stable when renaming a label. Education and Experience intentionally share the same painting. Reordering chapters also requires checking the scene components in `SpatialExperience.jsx`. Keep each record's `harmony` with the record when moving it.

Run `node --test src/data/chapters.test.js` to check scene assignments and sound cues. Preview both phone and desktop layouts before publishing, especially after changing caption lengths.

## Production build

```powershell
npm run build
```

The build writes to `dist/`, which is generated and not committed. To preview it:

```powershell
npm run preview
```

Then open:

```text
http://127.0.0.1:4173/prerak-portfolio/
```

GitHub Pages builds and deploys from `main`. Commit source, runtime assets, and `package-lock.json`; leave dependencies, build output, and local previews out of Git. Put diagnostic screenshots and generated drafts under `tmp/`.

# Prerak Pandey — Portfolio

Interactive single-page Vite/React portfolio for backend, full-stack, online-services, and game-technology applications.

The Home chapter uses original and openly licensed audio. See the [soundscape credits](public/audio/home-v1/CREDITS.md) for sources and licenses.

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

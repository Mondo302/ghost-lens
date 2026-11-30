---
inclusion: always
---
# Tech stack (source: docs/CONTRACT.md; change the contract first, never silently)

- **web/**: Vite + React + TypeScript, dev port 5173. Face tracking with `@mediapipe/tasks-vision`
  FaceLandmarker (Apache-2.0), model loaded from Google's official storage URL (record URL and version).
  Canvas 2D rendering. Tests: Vitest, fast-check for property tests (validator, anchor math), jsdom.
  The API base comes from `VITE_API_URL`.
- **server/**: Node 24 + Express 5, `node:sqlite` (built in, no native deps), multer for uploads, cors.
  Port 8787. Tests: `node --test`. Uploads in `server/data/` (gitignored). Built-ins seeded from
  `lenses/catalog.json`.
- **lenses/**: built-in packs `lenses/<id>/lens.json` + PNGs + `thumb.png`; art is original SVG rendered to PNG.
- Node 24, npm, one package.json per app, no monorepo tooling.
- Engine API, lens pack format v0 and catalog routes are defined in docs/CONTRACT.md. Code to that file.
- Preview is mirrored; snapshot and recording are not.

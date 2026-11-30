# Ghost Lens: shared contract for the build (2026-11-30)

Every engineer builds against this file. If you need to change it, say so in your report; do not change it silently.
Source of truth for product decisions: docs/project-pack.md (the team's project pack).

## Hard rules (contest compliance)
- Never write the resurrected app's name or its parent company's trademarks anywhere in code, UI, lens files, art or
  comments (scripts/compliance-check.mjs enforces this). The ONLY allowed places are README.md's short "what this
  resurrects" and "Not affiliated" sections, and the upstream repo names in NOTICE.md.
- All lens art is original, drawn by us (SVG source -> PNG). No copied images, logos or characters from anywhere.
- No secrets in the repo. No API keys are needed.
- `.kiro/` is committed and never in .gitignore.
- Video stays in the browser. Nothing is uploaded except a lens pack the user chooses to publish.

## Repo layout
```
ghost-lens/
  .kiro/            specs/, steering/, hooks/      (committed)
  web/              Vite + TypeScript + React client (port 5173 in dev)
    src/camera/     getUserMedia wrapper
    src/lens/       face tracking + lens engine + pack validator
    src/ui/         screens and components
    src/api/        catalog client (talks only to the API below)
  server/           Node 24 + Express, catalog API, node:sqlite (built in; no native deps), port 8787
  lenses/           built-in lens packs: lenses/<id>/lens.json, lenses/<id>/*.png, lenses/<id>/thumb.png, lenses/catalog.json
  docs/
```
Node 24 is installed. Use npm. One package.json per app (web/, server/); no monorepo tooling.

## Lens pack format v0 (our own, open)
```json
{
  "version": 0,
  "id": "ghost-001",
  "name": "Ghost",
  "category": "Spooky",
  "layers": [
    { "type": "sprite", "src": "ghost-sheet.png", "anchor": "head", "scale": 1.4, "offset": [0, -0.1] },
    { "type": "tint", "color": "#BFD8FF", "opacity": 0.15 },
    { "type": "filter", "name": "scanlines" }
  ],
  "triggers": [ { "on": "mouthOpen", "do": "show", "layer": 0 } ]
}
```
- `anchor`: one of `head` (whole face box, center), `forehead`, `eyes` (between the eyes), `leftEye`, `rightEye`, `nose`, `mouth`, `chin`, `frame-top-left`, `frame-top-right` (screen corners, not the face).
- `scale`: multiple of the face width (for face anchors) or of the frame width (for frame anchors).
- `offset`: [x, y] as fractions of face width / height, positive y = down.
- `rotate` (optional, default true): sprite follows head roll.
- layer types: `sprite` (PNG/WebP in the same folder), `tint` (whole-frame color wash), `filter` (one of `scanlines`, `glow`, `glitch`, `grayscale`, `green-grade`, `pale`).
- triggers: `on` is `mouthOpen` | `blink`; `do` is `show` (layer visible only while triggered) | `hide` | `pulse`.
- Upload limits (server AND client validate): JSON schema valid, total size <= 2 MB, only `.json`, `.png`, `.webp`, no other files, no `<script`, no `javascript:`; max 8 layers; image names `[a-z0-9-]+\.(png|webp)`.

## Lens engine API (web/src/lens/engine.ts)
```ts
export type LensPack = { version: 0; id: string; name: string; category: string; layers: Layer[]; triggers?: Trigger[] };
export interface LensEngine {
  start(video: HTMLVideoElement, canvas: HTMLCanvasElement): Promise<void>; // loads face tracker, starts the render loop
  setLens(pack: LensPack | null, assetBaseUrl: string): Promise<void>;       // null = no lens
  setStill(still: boolean): void;                                            // reduced motion: no pulse/glitch animation
  stop(): void;
  onStatus(cb: (s: "loading-tracker" | "ready" | "no-face" | "face" | "lens-error" | "tracker-error" | "reduced-quality") => void): void;
  perf(): EnginePerf; // fps, detection ms, quality level, delegate (shown with ?debug=1)
  snapshot(): Promise<Blob>;                                                  // PNG, NOT mirrored
  canvasStream(fps?: number): MediaStream;                                    // for clip recording
}
export function createLensEngine(): LensEngine;
export function validateLensPack(json: unknown): { ok: true; pack: LensPack } | { ok: false; errors: string[] };
```
Preview canvas is drawn mirrored (selfie); snapshot and recording are not mirrored.
Face tracking: @mediapipe/tasks-vision FaceLandmarker (Apache-2.0), model file loaded from the official Google storage URL; record the exact URL and version used.

## Catalog API (server, base http://localhost:8787 in dev; the web reads VITE_API_URL)
Route layout follows the open-source community catalog server (credited in NOTICE.md); the code is ours.
- `GET  /health` -> `{ "ok": true, "lenses": <count> }`
- `GET  /vc/v1/explorer/top` -> `{ "lenses": Lens[] }`
- `GET  /vc/v1/explorer/categories` -> `{ "categories": [{ "id": "spooky", "name": "Spooky", "count": 5 }] }`
- `GET  /vc/v1/explorer/category/lenses?category=spooky` -> `{ "lenses": Lens[] }`
- `POST /vc/v1/explorer/search` body `{ "query": "ghost" }` -> `{ "lenses": Lens[] }` (case-insensitive on name and category)
- `GET  /vc/v1/explorer/scheduled` -> `{ "lenses": Lens[] }` (may be empty)
- `POST /vc/v1/import/lens` multipart: field `pack` (lens.json) + image files -> 201 `{ "lens": Lens }` | 400 `{ "error": "<plain sentence>" }` | 413
- `POST /vc/v1/reporting/lens` body `{ "id": "...", "reason": "..." }` -> 202 `{ "ok": true }`
- `GET  /media/<id>/<file>` -> the lens files (built-in from lenses/, uploaded from server/data/uploads/)
Lens object:
```json
{ "id": "ghost-001", "name": "Ghost", "category": "Spooky", "thumbnail": "/media/ghost-001/thumb.png", "scheduled?": { "from": "YYYY-MM-DD", "to": "YYYY-MM-DD" },
  "pack": "/media/ghost-001/lens.json", "author": "Ghost Lens team", "license": "CC0", "createdAt": "2026-11-30T00:00:00Z" }
```
CORS: allow the web origin. Uploads go to server/data/ (gitignored). Built-ins are seeded from lenses/catalog.json at start.

## The built-in lenses (ids)
The 8 starter lenses: ghost-001 Ghost (Spooky), pumpkin-002 Pumpkin Head (Spooky), vampire-003 Vampire (Spooky),
skeleton-004 Skeleton (Spooky), witch-005 Witch Hat (Costume), neon-006 Neon Retro (Retro), web-007 Spiderweb Corner (Spooky),
zombie-008 Zombie Tint (Color).
Added 2026-11-30: mummy-009 Mummy Wraps (Spooky), cat-010 Black Cat (Costume), devil-011 Little Devil (Costume),
frost-012 First Frost (Seasonal; catalog entry has `"scheduled": {"from": "2026-12-01", "to": "2027-01-31"}`).
All lens art is original, drawn for this project (CC0). No known character, brand or game look-alikes.

## Design tokens
bg #12101F, surface #1E1A33, accent #8A4DFF, highlight #FF8A1F, text #F4F1FF (contrast >= 4.5:1). Inter or system sans, two weights.

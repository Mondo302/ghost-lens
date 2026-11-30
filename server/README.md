# Ghost Lens catalog server

Minimal Express server for the lens catalog (see `../docs/CONTRACT.md`, "Catalog API").
The route layout follows the community catalog server's `/vc/v1/explorer/*` paths; the code is original.
Node 24 is required (uses the built-in `node:sqlite`, no native modules).

## Run
```
cd server
npm install
npm start          # http://localhost:8787
npm run dev        # restarts on file change
npm test           # node --test
```

## Environment
- `PORT` (default `8787`)
- `WEB_ORIGIN` CORS origin, comma list allowed (default `http://localhost:5173`)
- `DATA_DIR` sqlite file and uploads (default `server/data`, gitignored)
- `LENSES_DIR` built-in lenses (default `../lenses`); built-ins are seeded from `catalog.json` at start.
  A missing `catalog.json` starts the server with 0 lenses and logs it.
  `catalog.json` may be an array of entries or `{ "lenses": [...] }`; each entry needs `id`, `name`, `category`
  and may add `thumbnail`, `author`, `license`, `createdAt`, `scheduled: { from, to }`.

## Routes
- `GET /health` -> `{ ok, lenses }`
- `GET /vc/v1/explorer/top` built-ins first, then newest uploads, max 20
- `GET /vc/v1/explorer/categories` -> `{ categories: [{ id, name, count }] }`
- `GET /vc/v1/explorer/category/lenses?category=spooky`
- `POST /vc/v1/explorer/search` `{ "query": "ghost" }` (case-insensitive, name and category)
- `GET /vc/v1/explorer/scheduled` lenses whose `scheduled` range includes today
- `POST /vc/v1/import/lens` multipart: field `pack` (lens.json) plus image files (any other field name).
  201 `{ lens }` with a Location header; 400 `{ error }`; 413 over 2 MB; 429 over 10 uploads per IP per hour.
  Checks: one pack, only .json/.png/.webp, image names `[a-z0-9-]+\.(png|webp)`, PNG/WebP magic bytes,
  no `<script` or `javascript:` in the JSON, schema v0 (max 8 layers), every sprite `src` uploaded.
- `POST /vc/v1/reporting/lens` `{ "id", "reason" }` -> 202 `{ ok: true }` (stored in sqlite)
- `GET /media/<id>/<file>` built-in files from `lenses/<id>/`, uploads from `DATA_DIR/uploads/<id>/`

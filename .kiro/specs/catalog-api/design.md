# Design: catalog API

- Express 5 app factory `createApp({dbPath, lensesDir, uploadsDir})` so tests run on a temp database and port.
- `node:sqlite` `DatabaseSync`; tables `lenses(id PK, name, category, thumbnail, pack, author, license, created_at, source)` and `reports(id, lens_id, reason, created_at)`. Prepared statements only.
- Route layout follows the community catalog server credited in NOTICE.md; the code is ours.
- One error envelope: `{ "error": "<plain sentence>" }` with 400 / 404 / 413 / 500.
- Media: resolve the path, confirm it stays inside the allowed folder, then `sendFile`.
- Uploads: see the upload spec.

# Requirements: catalog API (server/)

Stories: U3, U6, U8, U9. Routes and Lens object: docs/CONTRACT.md.

1. WHEN the server starts, THE SYSTEM SHALL seed built-in lenses from `lenses/catalog.json` into node:sqlite without duplicating them on restart.
2. WHEN `GET /health` is called, THE SYSTEM SHALL return `{ok:true, lenses:<count>}`.
3. WHEN `GET /vc/v1/explorer/top` is called, THE SYSTEM SHALL return `{lenses: Lens[]}`.
4. WHEN `GET /vc/v1/explorer/categories` is called, THE SYSTEM SHALL return each category with id, name and lens count.
5. WHEN `GET /vc/v1/explorer/category/lenses?category=<id>` is called, THE SYSTEM SHALL return only lenses in that category, and an empty list for an unknown category.
6. WHEN `POST /vc/v1/explorer/search` receives `{query}`, THE SYSTEM SHALL match name and category case-insensitively; WHEN the query is missing or not a string, THE SYSTEM SHALL return 400 with `{error}`.
7. WHEN `GET /vc/v1/explorer/scheduled` is called, THE SYSTEM SHALL return `{lenses: Lens[]}`, possibly empty.
8. WHEN `POST /vc/v1/reporting/lens` receives a known id and a reason, THE SYSTEM SHALL store the report and return 202 `{ok:true}`; else 400.
9. WHEN `GET /media/<id>/<file>` is called, THE SYSTEM SHALL serve the file from `lenses/` or `server/data/uploads/`, and SHALL reject path traversal with 400 or 404.
10. THE SYSTEM SHALL allow CORS from the web origin only, and SHALL use parameterized SQL only.

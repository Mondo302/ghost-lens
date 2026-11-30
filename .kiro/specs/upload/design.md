# Design: upload

- Client: a form takes lens.json plus images, runs `validateLensPack` and the size/type checks, then posts multipart to `POST /vc/v1/import/lens` (field `pack` + image files).
- Server: multer memory storage with a 2 MB total limit (413 on overflow); checks file types, names, content scan, schema, image references, id uniqueness; only then writes to `server/data/uploads/<id>/` and inserts the row in one step.
- Errors use the envelope `{ "error": "<plain sentence>" }`.
- Uploaded files are served back only through `/media/<id>/<file>`.

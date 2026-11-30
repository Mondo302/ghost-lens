# Requirements: lens pack upload

Story: U6. Test plan row: Upload (valid pack, oversize, wrong type, script content). Limits: docs/CONTRACT.md.

1. WHEN a creator submits a valid pack (lens.json + its images), THE SYSTEM SHALL store it, return 201 `{lens}`, and list it in the catalog and search.
2. WHEN the total upload exceeds 2 MB, THE SYSTEM SHALL return 413 and store nothing.
3. WHEN any file is not `.json`, `.png` or `.webp`, or an image name does not match `[a-z0-9-]+\.(png|webp)`, THE SYSTEM SHALL return 400 with a plain sentence naming the file.
4. WHEN any file contains `<script` or `javascript:`, THE SYSTEM SHALL return 400 and store nothing.
5. WHEN lens.json fails the v0 schema or has more than 8 layers, or a layer references a missing image, THE SYSTEM SHALL return 400 listing the problem.
6. WHEN the pack id already exists, THE SYSTEM SHALL reject it with 400 rather than overwrite a lens.
7. THE SYSTEM SHALL validate on the client before sending AND on the server.
8. WHEN the upload succeeds, THE SYSTEM SHALL let the creator apply the new lens immediately.

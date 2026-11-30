# Ghost Lens

A browser-based webcam lens app. It is a resurrection of the discontinued Snap Camera desktop app: same idea
(live face lenses for your webcam), rebuilt from scratch for the web.

Open the page, allow your camera, pick a lens, and the effect follows your face live. No install, no account.

**Demo:** TBD

## Privacy
Your video is processed in your browser and never leaves your device. The only thing ever uploaded is a lens pack
you choose to publish.

## Run it locally
Requires Node 24.

```bash
# API (port 8787)
cd server && npm install && npm start

# Web client (port 5173), in a second terminal
cd web && npm install && npm run dev
```

The web client reads the API address from `VITE_API_URL` (for example `VITE_API_URL=http://localhost:8787` in
`web/.env.local`).

Compliance check (also runs in CI): `node scripts/compliance-check.mjs`

## Lens packs
A lens is a small open JSON file plus PNG or WebP images:

```json
{ "version": 0, "id": "ghost-001", "name": "Ghost", "category": "Spooky",
  "layers": [ { "type": "sprite", "src": "ghost-sheet.png", "anchor": "head", "scale": 1.4 } ],
  "triggers": [ { "on": "mouthOpen", "do": "show", "layer": 0 } ] }
```

Layers are `sprite` (anchored to a face point or a screen corner), `tint` or `filter`; triggers react to an open
mouth or a blink. Uploads are limited to 2 MB, `.json`/`.png`/`.webp`, 8 layers. Full format and API:
[docs/CONTRACT.md](docs/CONTRACT.md).

## Built on existing open source
- The catalog API's route layout follows the community catalog server
  [ptrumpis/snap-camera-server](https://github.com/ptrumpis/snap-camera-server) (MIT), itself a fork of
  jaku/SnapCameraPreservation. No upstream code is copied; the server code is ours. See [NOTICE.md](NOTICE.md).
- Libraries: React, Vite, TypeScript, @mediapipe/tasks-vision, Express and others, with licenses in NOTICE.md.
- Built during the Kiroween submission period (Oct 30 - Dec 4, 2026): the web client, lens engine, lens format,
  catalog and upload server, upload flow, and all lenses.

## Built with
The code is written by Claude Code agents directed by the project lead. The `.kiro` folder holds the specs
(requirements, design, tasks per area), steering (product, tech, compliance) and hooks (lens validation,
typecheck, compliance check) that the lead runs in Kiro. What Kiro actually did is logged in
[docs/kiro-notes.md](docs/kiro-notes.md).

## Not affiliated
Ghost Lens is an independent project. It is not affiliated with, endorsed by or sponsored by Snap Inc. "Snap" and
"Snapchat" are trademarks of their owners. No Snap lenses, code or artwork are used.

## License
MIT. See [LICENSE](LICENSE).

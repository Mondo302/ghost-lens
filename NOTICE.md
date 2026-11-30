# NOTICE

Ghost Lens is released under the MIT License (see LICENSE). Copyright (c) 2026 Ghost Lens team.

## What is original
Written by the Ghost Lens team during the Kiroween submission period (Oct 30 - Dec 4, 2026):
the browser client, camera handling, face-tracking integration and lens engine, the lens pack format, the lens
validator, the catalog and upload server code, the UI and design system, all lens art (drawn by us as SVG and
rendered to PNG), the tests, the scripts, and the `.kiro` specs, steering and hooks.

## What is credited
- **Catalog route layout.** The server's route paths (`/vc/v1/explorer/*`, `/vc/v1/import/lens`,
  `/vc/v1/reporting/lens`) follow the open-source community catalog server
  [github.com/ptrumpis/snap-camera-server](https://github.com/ptrumpis/snap-camera-server) (MIT), itself a fork
  of [jaku/SnapCameraPreservation](https://github.com/jaku/SnapCameraPreservation). Only the route layout is
  followed; **no upstream code is copied**, so no upstream copyright line is required in LICENSE. If upstream code
  is ever copied in, its MIT copyright notice must be added here and to LICENSE.
- No lenses, code, logos or artwork from the discontinued desktop app are used.

## Third-party libraries (installed through npm, not vendored)
| Library | License | Used in |
|---|---|---|
| React, React DOM | MIT | web |
| Vite, @vitejs/plugin-react | MIT | web |
| TypeScript | Apache-2.0 | web |
| @mediapipe/tasks-vision (FaceLandmarker) | Apache-2.0 | web |
| Vitest, fast-check, jsdom | MIT | web (tests) |
| ESLint and plugins | MIT | web (dev) |
| Express | MIT | server |
| cors | MIT | server |
| multer | MIT | server |
| @resvg/resvg-js | MPL-2.0 | lenses/tools (renders our SVG art to PNG) |
| Node.js built-ins (`node:sqlite`, `node:test`) | MIT (Node.js) | server |

## Self-hosted face tracker files (served by the built site, not stored in this repo)
The build (`web/scripts/tracker-assets.mjs`) puts these under `mediapipe/` in the site, so face tracking works on
networks that block the CDNs; the app falls back to the CDN copies if they fail to load.
- **MediaPipe Tasks Vision wasm** (`vision_wasm_internal.*`, `vision_wasm_nosimd_internal.*`): copied unmodified from
  the `wasm/` folder of the npm package `@mediapipe/tasks-vision` 0.10.35, Copyright Google LLC, Apache License 2.0
  (package.json `"license": "Apache-2.0"`).
- **FaceLandmarker model** (`face_landmarker.task`, float16 v1): downloaded unmodified from
  `https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task`
  and checked against SHA-256 `64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff`. Copyright Google LLC,
  Apache License 2.0, as stated on the model card linked from Google's FaceLandmarker guide
  (https://huggingface.co/litert-community/MediaPipe-FaceLandmarker: "License: apache-2.0", citing Google's
  "Model Card MediaPipe Face Mesh V2" and "MediaPipe BlazeFace Model Card (Short Range)"). Confirmed 2026-11-30 in
  Google's own PDF, https://storage.googleapis.com/mediapipe-assets/Model%20Card%20MediaPipe%20Face%20Mesh%20V2.pdf,
  which states "Licensed under Apache License, Version 2.0".
- Apache License 2.0 text: https://www.apache.org/licenses/LICENSE-2.0

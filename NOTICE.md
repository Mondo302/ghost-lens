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

The FaceLandmarker model file is downloaded at runtime from Google's official storage; it is not stored in this
repo. Its URL and version are recorded in `web/src/lens`.

---
inclusion: always
---
# Product: Ghost Lens

Ghost Lens is a browser webcam-lens app: open one URL, allow the camera, pick a lens, and an effect tracks your
face live. It resurrects a discontinued desktop webcam-lens app (named only in README.md and NOTICE.md), rebuilt
from scratch for the web with an open lens pack format and a public catalog. Kiroween 2026, Resurrection category.

## Users
- **Viewer:** wants a fun lens on their face in seconds, no install, no account.
- **Creator:** writes a small JSON lens pack plus PNGs by hand and publishes it to the catalog.
- **Judge:** opens the demo URL cold and must reach a working lens in under 30 seconds.

## Stories (MoSCoW, from docs/project-pack.md 2.3)
- Must: U1 see myself live; U2 pick a lens from a grid, effect tracks my face; U3 search and filter by category
  (served by the API); U4 at least 8 original spooky lenses.
- Should: U5 photo or short clip, download; U6 creator uploads a lens pack and it appears in the catalog.
- Could: U7 use it in a meeting by sharing the tab; U8 top and scheduled lenses on home; U9 report a lens.

## Non-goals
- Rendering the old app's lens files or using any of its content.
- Registering a system virtual camera (a browser cannot).
- Accounts, payments, social features.
- Native mobile apps (phone browsers should work; desktop Chrome is the tested target).

## Privacy
Video never leaves the browser. The only upload is a lens pack the user chooses to publish.

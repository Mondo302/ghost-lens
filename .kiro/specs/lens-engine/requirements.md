# Requirements: lens engine (web/src/lens, web/src/camera)

Stories: U1, U2, U4, U5, U7. Source: docs/project-pack.md 2.3 and 11.

## R1 Camera (U1)
1. WHEN the user starts the camera and grants permission, THE SYSTEM SHALL show the live webcam preview, mirrored.
2. WHEN permission is denied, no camera exists, or the camera is busy, THE SYSTEM SHALL show a plain message naming the cause and a retry action, and SHALL NOT crash.

## R2 Face tracking and lens rendering (U2, U4)
1. WHEN the tracker is loading, THE SYSTEM SHALL report status `loading-tracker`.
2. WHEN a lens is selected and a face is visible, THE SYSTEM SHALL draw each sprite at its anchor, scaled to face width, rotated with head roll unless `rotate` is false.
3. WHEN the face is lost, THE SYSTEM SHALL report `no-face` and hide face-anchored sprites; WHEN it returns, THE SYSTEM SHALL resume within a few frames without user action.
4. WHEN a trigger condition (`mouthOpen`, `blink`) holds, THE SYSTEM SHALL apply its action (`show`, `hide`, `pulse`) to the named layer.
5. WHEN reduced motion is on (`setStill(true)`), THE SYSTEM SHALL NOT animate pulse or glitch effects.
6. WHEN a lens pack fails validation or its images fail to load, THE SYSTEM SHALL report `lens-error` and keep the camera running with no lens.
7. THE SYSTEM SHALL ship at least 8 original lenses (ids in docs/CONTRACT.md).

## R3 Validation
1. WHEN `validateLensPack` receives input, THE SYSTEM SHALL return `{ok:true, pack}` only for a pack matching format v0 (version 0, max 8 layers, known anchors, layer types, filters, triggers, image names `[a-z0-9-]+\.(png|webp)`), else `{ok:false, errors}` with one plain sentence per problem.

## R4 Capture (U5, U7)
1. WHEN the user takes a photo, THE SYSTEM SHALL produce an un-mirrored PNG for download.
2. WHEN the user records a clip, THE SYSTEM SHALL record the canvas stream and offer it for download.

## Non-functional
- Target 24+ fps on desktop Chrome on a mid-range laptop (confirm in the spike).
- No video frame leaves the browser.

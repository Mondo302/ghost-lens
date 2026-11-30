# Design: lens engine

Interface: `web/src/lens/engine.ts` exactly as in docs/CONTRACT.md (`createLensEngine`, `validateLensPack`).

- **Camera** (`web/src/camera`): wraps `getUserMedia`, maps `NotAllowedError`, `NotFoundError`, `NotReadableError` to typed reasons for the UI.
- **Tracker**: MediaPipe tasks-vision FaceLandmarker in VIDEO mode, one face, model from Google's storage URL. Landmarks to anchors is a pure function (property-tested): face box, forehead, eyes, leftEye, rightEye, nose, mouth, chin; frame anchors use the canvas size.
- **Render loop**: `requestAnimationFrame`; draw video mirrored on the preview, then tint, sprites, filters. Snapshot and `canvasStream` use an un-mirrored pass.
- **Triggers**: mouth-open and blink from landmark distance ratios with thresholds; pure functions.
- **Status**: `onStatus` emits `loading-tracker | ready | no-face | face | lens-error` on change only.
- **Validator**: pure, no DOM; shared rules with the server's upload check (same limits).
- **Errors**: tracker load failure and image load failure become statuses, never thrown into React.

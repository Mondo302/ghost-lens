import type { EngineStatus } from "../lens/engine";

const STATUS_HINT: Partial<Record<EngineStatus, string>> = {
  "loading-tracker": "Loading face tracking…",
  "no-face": "No face found. Face the camera with your face in the light.",
  "tracker-error": "Face tracking did not load. Check your connection and try again.",
  "reduced-quality": "This device is busy, so face tracking now runs in light mode.",
};
const LENS_FAILED = "This lens did not load. Pick another one.";

// The live view's status line. A failed lens is its own flag (cleared only when a lens loads or another is
// picked), so the tracker's next status cannot replace the message before the person reads it.
export function liveHint(s: { status: EngineStatus; lightMode: boolean; lensError: boolean }): string | undefined {
  if (s.lensError) return LENS_FAILED;
  return STATUS_HINT[s.status] ?? (s.lightMode ? STATUS_HINT["reduced-quality"] : undefined);
}

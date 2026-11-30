// Pure face geometry from MediaPipe FaceLandmarker output (478 points, x/y normalized 0..1,
// unmirrored camera coordinates). Everything here works in pixel space: call toPixels first.
// "leftEye"/"rightEye" mean the PERSON's left/right eye (in the mirrored preview the person's
// left eye appears on the left of the screen, like a mirror).
import type { Anchor, FaceAnchor } from "./validate";

export type Pt = { x: number; y: number };
export type Landmark = { x: number; y: number; z?: number };

// Face mesh indices (canonical MediaPipe face mesh topology).
export const LM = {
  foreheadTop: 10, chin: 152, noseTip: 1, betweenEyes: 168,
  cheekRight: 234, cheekLeft: 454, // person's right cheek is on the image left (unmirrored)
  rightEyeOuter: 33, rightEyeInner: 133, rightEyeTop: 159, rightEyeBottom: 145,
  leftEyeInner: 362, leftEyeOuter: 263, leftEyeTop: 386, leftEyeBottom: 374,
  lipUpperInner: 13, lipLowerInner: 14, mouthRight: 61, mouthLeft: 291,
} as const;
export const LANDMARK_COUNT = 478;

export const BLINK_EAR = 0.18;    // eye aspect ratio below this on both eyes = blink
export const MOUTH_OPEN = 0.35;   // inner-lip gap / mouth width above this = mouth open

export type FacePose = {
  box: { x: number; y: number; w: number; h: number };
  width: number;   // cheek to cheek
  height: number;  // forehead top to chin
  roll: number;    // radians, 0 = level, positive = clockwise on screen (y grows down)
  anchors: Record<FaceAnchor, Pt>;
  mouthOpen: number;
  ear: number;     // mean eye aspect ratio
};

export type Placement = { x: number; y: number; size: number; roll: number; corner?: "tl" | "tr" };

export const toPixels = (lms: readonly Landmark[], w: number, h: number): Pt[] =>
  lms.map((p) => ({ x: p.x * w, y: p.y * h }));

const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
const mid = (a: Pt, b: Pt): Pt => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

export function eyeAspectRatio(p: readonly Pt[]): number {
  const r = dist(p[LM.rightEyeTop], p[LM.rightEyeBottom]) / (dist(p[LM.rightEyeOuter], p[LM.rightEyeInner]) || 1);
  const l = dist(p[LM.leftEyeTop], p[LM.leftEyeBottom]) / (dist(p[LM.leftEyeInner], p[LM.leftEyeOuter]) || 1);
  return (r + l) / 2;
}

export function mouthOpenRatio(p: readonly Pt[]): number {
  return dist(p[LM.lipUpperInner], p[LM.lipLowerInner]) / (dist(p[LM.mouthRight], p[LM.mouthLeft]) || 1);
}

/** null when the landmark list is not a full face mesh. */
export function facePose(p: readonly Pt[]): FacePose | null {
  if (p.length < 468) return null;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (let i = 0; i < 468; i++) {
    const q = p[i];
    if (!Number.isFinite(q.x) || !Number.isFinite(q.y)) return null;
    if (q.x < minX) minX = q.x; if (q.x > maxX) maxX = q.x;
    if (q.y < minY) minY = q.y; if (q.y > maxY) maxY = q.y;
  }
  const rightEye = mid(p[LM.rightEyeOuter], p[LM.rightEyeInner]);
  const leftEye = mid(p[LM.leftEyeInner], p[LM.leftEyeOuter]);
  // Person's right eye is on the image left, so for a level face this vector points +x.
  const roll = Math.atan2(leftEye.y - rightEye.y, leftEye.x - rightEye.x);
  const box = { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
  return {
    box,
    width: dist(p[LM.cheekRight], p[LM.cheekLeft]),
    height: dist(p[LM.foreheadTop], p[LM.chin]),
    roll,
    anchors: {
      head: { x: minX + box.w / 2, y: minY + box.h / 2 },
      forehead: { ...p[LM.foreheadTop] },
      eyes: mid(rightEye, leftEye),
      leftEye, rightEye,
      nose: { ...p[LM.noseTip] },
      mouth: mid(p[LM.lipUpperInner], p[LM.lipLowerInner]),
      chin: { ...p[LM.chin] },
    },
    mouthOpen: mouthOpenRatio(p),
    ear: eyeAspectRatio(p),
  };
}

const isFrameAnchor = (a: Anchor): a is "frame-top-left" | "frame-top-right" =>
  a === "frame-top-left" || a === "frame-top-right";

/**
 * Where a sprite goes. Face anchors: centre point (offset applied in the face's own rotated
 * frame), size = scale * face width. Frame anchors: the corner point, size = scale * frame width.
 * Returns null for a face anchor when there is no face.
 */
export function placeAnchor(
  pose: FacePose | null, anchor: Anchor, scale: number, offset: readonly [number, number],
  frameW: number, rotate = true,
): Placement | null {
  if (isFrameAnchor(anchor)) {
    const tl = anchor === "frame-top-left";
    return { x: tl ? 0 : frameW, y: 0, size: scale * frameW, roll: 0, corner: tl ? "tl" : "tr" };
  }
  if (!pose) return null;
  const a = pose.anchors[anchor];
  const dx = offset[0] * pose.width, dy = offset[1] * pose.height;
  const c = Math.cos(pose.roll), s = Math.sin(pose.roll);
  return {
    x: a.x + dx * c - dy * s,
    y: a.y + dx * s + dy * c,
    size: scale * pose.width,
    roll: rotate ? pose.roll : 0,
  };
}

/** Mirror a placement horizontally inside a frame of width w (selfie preview). */
export function mirrorPlacement(p: Placement, w: number): Placement {
  const corner = p.corner === "tl" ? "tr" : p.corner === "tr" ? "tl" : undefined;
  return { x: w - p.x, y: p.y, size: p.size, roll: -p.roll, ...(corner ? { corner } : {}) };
}

/** Exponential smoothing; alpha 1 = no smoothing. Jumps larger than snapPx reset (new face). */
export function smoothPlacement(prev: Placement | null, next: Placement, alpha = 0.5, snapPx = 120): Placement {
  if (!prev || Math.hypot(next.x - prev.x, next.y - prev.y) > snapPx) return next;
  const k = (a: number, b: number) => a + (b - a) * alpha;
  return { ...next, x: k(prev.x, next.x), y: k(prev.y, next.y), size: k(prev.size, next.size), roll: k(prev.roll, next.roll) };
}

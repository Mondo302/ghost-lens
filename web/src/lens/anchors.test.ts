import { describe, expect, it } from "vitest";
import fc from "fast-check";
import {
  BLINK_EAR, LANDMARK_COUNT, LM, MOUTH_OPEN, facePose, mirrorPlacement, placeAnchor, smoothPlacement, toPixels,
} from "./anchors";
import type { Placement, Pt } from "./anchors";
import { ANCHORS } from "./validate";

type FaceSpec = { cx: number; cy: number; w: number; h: number; roll: number; eyeGap: number; mouthGap: number };

/** Synthetic face mesh: key landmarks at known spots in the face's own frame, rotated by roll. */
function makeFace(f: FaceSpec): Pt[] {
  const local: Pt[] = Array.from({ length: LANDMARK_COUNT }, (_, i) => ({
    x: (((i * 37) % 90) / 100 - 0.45) * f.w, y: (((i * 53) % 90) / 100 - 0.45) * f.h,
  }));
  const set = (i: number, x: number, y: number) => { local[i] = { x: x * f.w, y: y * f.h }; };
  set(LM.foreheadTop, 0, -0.5); set(LM.chin, 0, 0.5);
  set(LM.cheekRight, -0.5, 0); set(LM.cheekLeft, 0.5, 0);
  set(LM.noseTip, 0, 0.05); set(LM.betweenEyes, 0, -0.1);
  set(LM.rightEyeOuter, -0.35, -0.1); set(LM.rightEyeInner, -0.1, -0.1);
  set(LM.leftEyeInner, 0.1, -0.1); set(LM.leftEyeOuter, 0.35, -0.1);
  local[LM.rightEyeTop] = { x: -0.225 * f.w, y: -0.1 * f.h - f.eyeGap * f.w };
  local[LM.rightEyeBottom] = { x: -0.225 * f.w, y: -0.1 * f.h + f.eyeGap * f.w };
  local[LM.leftEyeTop] = { x: 0.225 * f.w, y: -0.1 * f.h - f.eyeGap * f.w };
  local[LM.leftEyeBottom] = { x: 0.225 * f.w, y: -0.1 * f.h + f.eyeGap * f.w };
  set(LM.mouthRight, -0.2, 0.25); set(LM.mouthLeft, 0.2, 0.25);
  local[LM.lipUpperInner] = { x: 0, y: 0.25 * f.h - f.mouthGap * f.w };
  local[LM.lipLowerInner] = { x: 0, y: 0.25 * f.h + f.mouthGap * f.w };
  const c = Math.cos(f.roll), s = Math.sin(f.roll);
  return local.map((p) => ({ x: f.cx + p.x * c - p.y * s, y: f.cy + p.x * s + p.y * c }));
}

const faceArb = fc.record({
  cx: fc.double({ min: 200, max: 1000, noNaN: true }),
  cy: fc.double({ min: 200, max: 500, noNaN: true }),
  w: fc.double({ min: 80, max: 400, noNaN: true }),
  h: fc.double({ min: 100, max: 500, noNaN: true }),
  roll: fc.double({ min: -0.6, max: 0.6, noNaN: true }),
  eyeGap: fc.double({ min: 0, max: 0.05, noNaN: true }),
  mouthGap: fc.double({ min: 0, max: 0.15, noNaN: true }),
});
const level = { cx: 640, cy: 360, w: 200, h: 260, roll: 0, eyeGap: 0.04, mouthGap: 0 };

describe("facePose", () => {
  it("level face has roll 0 and width/height from cheeks and forehead-chin", () => {
    const p = facePose(makeFace(level))!;
    expect(p.roll).toBeCloseTo(0, 10);
    expect(p.width).toBeCloseTo(200, 6);
    expect(p.height).toBeCloseTo(260, 6);
    expect(p.anchors.nose.x).toBeCloseTo(640, 6);
    expect(p.anchors.nose.y).toBeCloseTo(360 + 0.05 * 260, 6);
  });

  it("recovers the head roll it was built with", () => {
    fc.assert(fc.property(faceArb, (f) => {
      expect(facePose(makeFace(f))!.roll).toBeCloseTo(f.roll, 6);
    }));
  });

  it("every face anchor lies inside the face box", () => {
    fc.assert(fc.property(faceArb, (f) => {
      const p = facePose(makeFace(f))!;
      for (const a of Object.values(p.anchors)) {
        expect(a.x).toBeGreaterThanOrEqual(p.box.x - 1e-9);
        expect(a.x).toBeLessThanOrEqual(p.box.x + p.box.w + 1e-9);
        expect(a.y).toBeGreaterThanOrEqual(p.box.y - 1e-9);
        expect(a.y).toBeLessThanOrEqual(p.box.y + p.box.h + 1e-9);
      }
    }));
  });

  it("returns null for a partial or broken mesh", () => {
    expect(facePose([])).toBeNull();
    expect(facePose(makeFace(level).slice(0, 400))).toBeNull();
    const bad = makeFace(level); bad[5] = { x: NaN, y: 1 };
    expect(facePose(bad)).toBeNull();
  });

  it("mouth ratio and blink EAR follow the gaps, with the thresholds on the right side", () => {
    const closed = facePose(makeFace({ ...level, mouthGap: 0, eyeGap: 0.04 }))!;
    const open = facePose(makeFace({ ...level, mouthGap: 0.12, eyeGap: 0.005 }))!;
    expect(closed.mouthOpen).toBeCloseTo(0, 10);
    expect(open.mouthOpen).toBeCloseTo(0.6, 6); // 0.24 w gap / 0.4 w width
    expect(closed.mouthOpen).toBeLessThan(MOUTH_OPEN);
    expect(open.mouthOpen).toBeGreaterThan(MOUTH_OPEN);
    expect(closed.ear).toBeCloseTo(0.32, 6); // 0.08 w / 0.25 w
    expect(closed.ear).toBeGreaterThan(BLINK_EAR);
    expect(open.ear).toBeLessThan(BLINK_EAR);
  });

  it("toPixels scales normalized landmarks", () => {
    expect(toPixels([{ x: 0.5, y: 0.25 }], 1280, 720)).toEqual([{ x: 640, y: 180 }]);
  });
});

describe("placeAnchor and mirroring", () => {
  const placementArb = fc.record({
    x: fc.double({ min: -2000, max: 2000, noNaN: true }),
    y: fc.double({ min: -2000, max: 2000, noNaN: true }),
    size: fc.double({ min: 0, max: 3000, noNaN: true }),
    roll: fc.double({ min: -3, max: 3, noNaN: true }),
  });

  it("mirroring twice is the identity", () => {
    fc.assert(fc.property(placementArb, fc.constantFrom<Placement["corner"]>(undefined, "tl", "tr"),
      fc.double({ min: 1, max: 4000, noNaN: true }), (p, corner, w) => {
        const q: Placement = corner ? { ...p, corner } : p;
        const back = mirrorPlacement(mirrorPlacement(q, w), w);
        expect(back.x).toBeCloseTo(q.x, 6);
        expect(back.y).toBe(q.y);
        expect(back.roll).toBe(q.roll);
        expect(back.corner).toBe(q.corner);
      }));
  });

  it("mirror flips x, roll and the frame corner", () => {
    expect(mirrorPlacement({ x: 100, y: 5, size: 10, roll: 0.3, corner: "tl" }, 1280))
      .toEqual({ x: 1180, y: 5, size: 10, roll: -0.3, corner: "tr" });
  });

  it("face anchors scale with face width; offset moves in the face's frame", () => {
    const pose = facePose(makeFace(level))!;
    const p = placeAnchor(pose, "head", 1.4, [0, -0.1], 1280)!;
    expect(p.size).toBeCloseTo(280, 6);
    expect(p.y).toBeCloseTo(pose.anchors.head.y - 26, 6);
    expect(p.roll).toBe(0);
    const tilted = facePose(makeFace({ ...level, roll: Math.PI / 2 }))!;
    const q = placeAnchor(tilted, "nose", 1, [0.5, 0], 1280)!;
    expect(q.y - tilted.anchors.nose.y).toBeCloseTo(100, 6); // +x in face frame = +y on screen at 90 degrees
    expect(placeAnchor(tilted, "nose", 1, [0, 0], 1280, false)!.roll).toBe(0);
  });

  it("frame anchors ignore the face and use frame width", () => {
    expect(placeAnchor(null, "frame-top-right", 0.25, [0, 0], 1280)).toEqual({ x: 1280, y: 0, size: 320, roll: 0, corner: "tr" });
    expect(placeAnchor(null, "frame-top-left", 0.5, [0, 0], 1000)!.corner).toBe("tl");
  });

  it("face anchors need a face", () => {
    for (const a of ANCHORS.filter((a) => !a.startsWith("frame-"))) expect(placeAnchor(null, a, 1, [0, 0], 1280)).toBeNull();
  });

  it("smoothing moves part way and snaps on large jumps", () => {
    const a: Placement = { x: 0, y: 0, size: 100, roll: 0 };
    expect(smoothPlacement(a, { x: 10, y: 0, size: 200, roll: 0.2 }, 0.5)).toEqual({ x: 5, y: 0, size: 150, roll: 0.1 });
    expect(smoothPlacement(a, { x: 500, y: 0, size: 100, roll: 0 }, 0.5).x).toBe(500);
    expect(smoothPlacement(null, a)).toBe(a);
  });
});

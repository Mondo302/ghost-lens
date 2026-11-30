import { describe, expect, it } from "vitest";
import { createQualityGovernor } from "./quality";

/** Feed frames at a fixed interval from t0 for durationMs; returns the levels the governor switched to. */
function run(g: ReturnType<typeof createQualityGovernor>, t0: number, frameMs: number, durationMs: number) {
  const changes: number[] = [];
  for (let t = t0; t <= t0 + durationMs; t += frameMs) {
    const c = g.tick(t);
    if (c !== null) changes.push(c);
  }
  return changes;
}

describe("quality governor", () => {
  it("stays at full quality at 60 fps", () => {
    const g = createQualityGovernor();
    expect(run(g, 0, 1000 / 60, 10_000)).toEqual([]);
    expect(g.level).toBe(0);
    expect(Math.round(g.fps()!)).toBe(60);
  });
  it("does not degrade for a dip shorter than 3 s", () => {
    const g = createQualityGovernor();
    run(g, 0, 16, 1000);
    expect(run(g, 1000, 66, 2500)).toEqual([]); // ~15 fps for 2.5 s
  });
  it("steps down to level 1 after about 3 s under 20 fps, then to level 2 after 3 s more", () => {
    const g = createQualityGovernor();
    run(g, 0, 16, 1000);
    const first = run(g, 1000, 66, 4000);
    expect(first).toEqual([1]);
    expect(g.level).toBe(1);
    expect(run(g, 5000, 66, 4000)).toEqual([2]);
    expect(run(g, 9000, 66, 10_000)).toEqual([]); // level 2 is the floor
  });
  it("steps back up after a long run at high fps", () => {
    const g = createQualityGovernor();
    run(g, 0, 66, 4000);
    expect(g.level).toBe(1);
    expect(run(g, 4000, 16, 12_000)).toEqual([0]);
  });
  it("ignores the gap after a hidden tab (one huge frame does not count as slow)", () => {
    const g = createQualityGovernor();
    run(g, 0, 16, 1000);
    expect(g.tick(60_000)).toBeNull();
    expect(run(g, 60_016, 16, 5000)).toEqual([]);
    expect(g.level).toBe(0);
  });
  it("reset() forgets the measured fps but keeps the level", () => {
    const g = createQualityGovernor();
    run(g, 0, 66, 4000);
    g.reset();
    expect(g.fps()).toBeNull();
    expect(g.level).toBe(1);
  });
});

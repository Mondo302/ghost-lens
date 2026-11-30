// Adaptive quality: watches the render loop's frame rate and steps detection down on slow machines.
//   level 0: detect every frame at full camera resolution
//   level 1: detect every other frame
//   level 2: detect every other frame on a downscaled copy of the camera frame
// It steps down after `degradeAfterMs` below `lowFps`, and back up after `recoverAfterMs` at or above `highFps`.
export type QualityLevel = 0 | 1 | 2;

export type QualityOptions = {
  lowFps?: number;
  highFps?: number;
  degradeAfterMs?: number;
  recoverAfterMs?: number;
  /** A frame gap longer than this (hidden tab, debugger) resets the measurement instead of counting. */
  maxGapMs?: number;
};

export function createQualityGovernor(opts: QualityOptions = {}) {
  const lowFps = opts.lowFps ?? 20;
  const highFps = opts.highFps ?? 50;
  const degradeAfterMs = opts.degradeAfterMs ?? 3000;
  const recoverAfterMs = opts.recoverAfterMs ?? 10_000;
  const maxGapMs = opts.maxGapMs ?? 500;
  let level: QualityLevel = 0;
  let ema: number | null = null; // smoothed frame time, ms
  let last: number | null = null;
  let lowSince: number | null = null;
  let highSince: number | null = null;

  function reset() { ema = null; last = null; lowSince = null; highSince = null; }

  return {
    get level() { return level; },
    fps(): number | null { return ema ? 1000 / ema : null; },
    reset,
    /** Call once per rendered frame. Returns the new level when it changes, else null. */
    tick(now: number): QualityLevel | null {
      if (last === null) { last = now; return null; }
      const dt = now - last;
      last = now;
      if (dt <= 0) return null;
      if (dt > maxGapMs) { ema = null; lowSince = null; highSince = null; return null; }
      ema = ema === null ? dt : ema * 0.9 + dt * 0.1;
      const fps = 1000 / ema;
      if (fps < lowFps) {
        highSince = null;
        lowSince ??= now;
        if (now - lowSince >= degradeAfterMs && level < 2) {
          level = (level + 1) as QualityLevel;
          lowSince = null;
          return level;
        }
      } else if (fps >= highFps) {
        lowSince = null;
        highSince ??= now;
        if (now - highSince >= recoverAfterMs && level > 0) {
          level = (level - 1) as QualityLevel;
          highSince = null;
          return level;
        }
      } else {
        lowSince = null; highSince = null;
      }
      return null;
    },
  };
}

export type QualityGovernor = ReturnType<typeof createQualityGovernor>;

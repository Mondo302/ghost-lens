// Pure trigger logic: which layers are visible and how much pulse they get this frame.
import type { LensPack } from "./validate";

export type Signals = { mouthOpen: boolean; blink: boolean };
export type LayerState = { visible: boolean; scale: number };

export const PULSE_AMOUNT = 0.15;
export const PULSE_PERIOD_MS = 400;

export function layerStates(pack: LensPack, signals: Signals, timeMs: number, still: boolean): LayerState[] {
  const out = pack.layers.map(() => ({ visible: true, scale: 1, hasShow: false, shown: false, hidden: false, pulse: false }));
  for (const t of pack.triggers ?? []) {
    const s = out[t.layer];
    if (!s) continue;
    const active = signals[t.on];
    if (t.do === "show") { s.hasShow = true; if (active) s.shown = true; }
    else if (t.do === "hide") { if (active) s.hidden = true; }
    else if (active) s.pulse = true;
  }
  return out.map((s) => ({
    visible: !s.hidden && (!s.hasShow || s.shown),
    scale: s.pulse && !still ? 1 + PULSE_AMOUNT * Math.abs(Math.sin((Math.PI * timeMs) / PULSE_PERIOD_MS)) : 1,
  }));
}

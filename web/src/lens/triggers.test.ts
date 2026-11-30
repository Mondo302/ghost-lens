import { describe, expect, it } from "vitest";
import { PULSE_AMOUNT, PULSE_PERIOD_MS, layerStates } from "./triggers";
import type { LensPack } from "./validate";

const pack = (triggers: LensPack["triggers"]): LensPack => ({
  version: 0, id: "t", name: "T", category: "Spooky",
  layers: [
    { type: "sprite", src: "a.png", anchor: "head" },
    { type: "sprite", src: "b.png", anchor: "mouth" },
    { type: "filter", name: "glow" },
  ],
  triggers,
});
const quiet = { mouthOpen: false, blink: false };
const mouth = { mouthOpen: true, blink: false };

describe("layerStates", () => {
  it("no triggers: everything visible at scale 1", () => {
    expect(layerStates(pack(undefined), mouth, 0, false)).toEqual([
      { visible: true, scale: 1 }, { visible: true, scale: 1 }, { visible: true, scale: 1 }]);
  });

  it("show: visible only while triggered", () => {
    const p = pack([{ on: "mouthOpen", do: "show", layer: 1 }]);
    expect(layerStates(p, quiet, 0, false)[1].visible).toBe(false);
    expect(layerStates(p, mouth, 0, false)[1].visible).toBe(true);
    expect(layerStates(p, quiet, 0, false)[0].visible).toBe(true);
  });

  it("hide: hidden while triggered, and hide beats show", () => {
    const p = pack([{ on: "blink", do: "hide", layer: 0 }, { on: "mouthOpen", do: "show", layer: 0 }]);
    expect(layerStates(p, { mouthOpen: true, blink: true }, 0, false)[0].visible).toBe(false);
    expect(layerStates(p, mouth, 0, false)[0].visible).toBe(true);
  });

  it("pulse: grows while triggered, but not in still mode", () => {
    const p = pack([{ on: "mouthOpen", do: "pulse", layer: 0 }]);
    const t = PULSE_PERIOD_MS / 2; // sine peak
    expect(layerStates(p, mouth, t, false)[0].scale).toBeCloseTo(1 + PULSE_AMOUNT, 10);
    expect(layerStates(p, mouth, t, true)[0].scale).toBe(1);
    expect(layerStates(p, quiet, t, false)[0].scale).toBe(1);
  });
});

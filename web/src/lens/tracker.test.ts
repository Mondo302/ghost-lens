import { describe, expect, it } from "vitest";
import { createWithFallback } from "./tracker";

describe("createWithFallback", () => {
  it("uses the GPU tracker when GPU init works", async () => {
    const calls: string[] = [];
    const r = await createWithFallback(async (d) => { calls.push(d); return `tracker-${d}`; });
    expect(r).toEqual({ tracker: "tracker-GPU", delegate: "GPU" });
    expect(calls).toEqual(["GPU"]);
  });
  it("falls back to CPU when GPU init throws", async () => {
    const calls: string[] = [];
    const r = await createWithFallback(async (d) => {
      calls.push(d);
      if (d === "GPU") throw new Error("WebGL context lost");
      return `tracker-${d}`;
    });
    expect(r).toEqual({ tracker: "tracker-CPU", delegate: "CPU" });
    expect(calls).toEqual(["GPU", "CPU"]);
  });
  it("reports the CPU error when both fail", async () => {
    await expect(createWithFallback(async (d) => { throw new Error(`${d} failed`); })).rejects.toThrow("CPU failed");
  });
});

import { describe, expect, it } from "vitest";
import { createFromSources, createWithFallback } from "./tracker";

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

describe("createFromSources", () => {
  const local = { wasm: "/ghost-lens/mediapipe/wasm", model: "/ghost-lens/mediapipe/face_landmarker.task" };
  const cdn = { wasm: "https://cdn.example/wasm", model: "https://models.example/face.task" };

  it("uses the first source (self-hosted) when it loads", async () => {
    const tried: string[] = [];
    const r = await createFromSources([local, cdn], (s) => async (d) => { tried.push(`${s.wasm}:${d}`); return `t@${s.wasm}`; });
    expect(r.tracker).toBe("t@/ghost-lens/mediapipe/wasm");
    expect(r.source).toBe(local);
    expect(r.delegate).toBe("GPU");
    expect(tried).toEqual(["/ghost-lens/mediapipe/wasm:GPU"]);
  });

  it("falls back to the CDN source when the self-hosted files fail on both delegates", async () => {
    const tried: string[] = [];
    const r = await createFromSources([local, cdn], (s) => async (d) => {
      tried.push(`${s === local ? "local" : "cdn"}:${d}`);
      if (s === local) throw new Error("404");
      return `t@${s.wasm}`;
    });
    expect(r.source).toBe(cdn);
    expect(r.tracker).toBe("t@https://cdn.example/wasm");
    expect(tried).toEqual(["local:GPU", "local:CPU", "cdn:GPU"]);
  });

  it("returns a factory bound to the source that worked (used later for the CPU rebuild)", async () => {
    const r = await createFromSources([local, cdn], (s) => async (d) => {
      if (s === local) throw new Error("404");
      return `${s.model}|${d}`;
    });
    expect(await r.make("CPU")).toBe("https://models.example/face.task|CPU");
  });

  it("reports the last source's error when every source fails", async () => {
    await expect(createFromSources([local, cdn], (s) => async () => { throw new Error(`${s === local ? "local" : "cdn"} blocked`); }))
      .rejects.toThrow("cdn blocked");
  });

  it("rejects an empty source list", async () => {
    await expect(createFromSources([], () => async () => "x")).rejects.toThrow("no tracker sources");
  });
});

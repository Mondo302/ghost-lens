// @vitest-environment node
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { prepareTrackerAssets, WASM_FILES } from "./tracker-assets.mjs";

const body = Buffer.from("fake model bytes");
const goodHash = createHash("sha256").update(body).digest("hex"); // independent: hash of the fixture itself
const fakeFetch = (bytes: Buffer, ok = true) => async () =>
  ({ ok, status: ok ? 200 : 403, arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length) });

function fixture() {
  const dir = mkdtempSync(join(tmpdir(), "gl-tracker-"));
  const wasmDir = join(dir, "wasm-src");
  mkdirSync(wasmDir);
  for (const n of WASM_FILES) writeFileSync(join(wasmDir, n), "w");
  return { outDir: join(dir, "out"), wasmDir, cacheFile: join(dir, "cache", "model.task") };
}

describe("prepareTrackerAssets", () => {
  it("copies the 4 wasm files and the model when the hash matches", async () => {
    const f = fixture();
    const r = await prepareTrackerAssets({ ...f, url: "x", expected: goodHash, fetchImpl: fakeFetch(body) });
    expect(r).toEqual({ wasmBytes: 4, modelBytes: 16 });
    expect(readFileSync(join(f.outDir, "face_landmarker.task")).toString()).toBe("fake model bytes");
    for (const n of WASM_FILES) expect(existsSync(join(f.outDir, "wasm", n))).toBe(true);
    expect(existsSync(f.cacheFile)).toBe(true);
  });

  it("rejects a model whose SHA-256 does not match and caches nothing", async () => {
    const f = fixture();
    await expect(prepareTrackerAssets({ ...f, url: "x", expected: goodHash, fetchImpl: fakeFetch(Buffer.from("tampered")) }))
      .rejects.toThrow("SHA-256 mismatch");
    expect(existsSync(f.cacheFile)).toBe(false);
    expect(existsSync(join(f.outDir, "face_landmarker.task"))).toBe(false);
  });

  it("uses the verified cache without downloading", async () => {
    const f = fixture();
    mkdirSync(join(f.cacheFile, ".."), { recursive: true });
    writeFileSync(f.cacheFile, body);
    const r = await prepareTrackerAssets({ ...f, url: "x", expected: goodHash, fetchImpl: () => { throw new Error("no network"); } });
    expect(r.modelBytes).toBe(16);
  });

  it("fails on a failed download", async () => {
    const f = fixture();
    await expect(prepareTrackerAssets({ ...f, url: "x", expected: goodHash, fetchImpl: fakeFetch(body, false) }))
      .rejects.toThrow("model download failed (403)");
  });
});

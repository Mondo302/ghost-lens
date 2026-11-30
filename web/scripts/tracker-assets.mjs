// Self-hosts the face tracker so it works on networks that block cdn.jsdelivr.net or storage.googleapis.com.
// Writes web/public/mediapipe/ (generated, gitignored):
//   wasm/  the tasks-vision wasm loader + binary (SIMD and no-SIMD builds), copied from node_modules
//          (@mediapipe/tasks-vision, Apache-2.0; the wasm/ folder ships inside that npm package)
//   face_landmarker.task  Google's FaceLandmarker model (Apache-2.0), downloaded once into web/.cache/ and
//          checked against MODEL_SHA256 before it is used. A wrong hash is an error, never served.
// Run by the Vite plugin in vite.config.ts on every dev/build, or directly: node scripts/tracker-assets.mjs
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const web = resolve(here, "..");

export const MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";
/** SHA-256 of the model at MODEL_URL, recorded 2026-11-30 (3,758,596 bytes). */
export const MODEL_SHA256 = "64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff";
/** FilesetResolver.forVisionTasks(base) loads one of these pairs (SIMD or not); the "module" variant is unused. */
export const WASM_FILES = [
  "vision_wasm_internal.js", "vision_wasm_internal.wasm",
  "vision_wasm_nosimd_internal.js", "vision_wasm_nosimd_internal.wasm",
];

const sha256 = (buf) => createHash("sha256").update(buf).digest("hex");

/** Returns the verified model bytes from the cache, downloading them when the cache is missing or wrong. */
async function verifiedModel(cacheFile, { url = MODEL_URL, expected = MODEL_SHA256, fetchImpl = fetch } = {}) {
  if (existsSync(cacheFile) && sha256(readFileSync(cacheFile)) === expected) return readFileSync(cacheFile);
  const res = await fetchImpl(url);
  if (!res.ok) throw new Error(`tracker-assets: model download failed (${res.status}) from ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  const got = sha256(buf);
  if (got !== expected) throw new Error(`tracker-assets: model SHA-256 mismatch: expected ${expected}, got ${got}`);
  mkdirSync(dirname(cacheFile), { recursive: true });
  writeFileSync(`${cacheFile}.tmp`, buf);
  renameSync(`${cacheFile}.tmp`, cacheFile);
  return buf;
}

/**
 * Copies the wasm files and the verified model into outDir. Returns the byte counts.
 * Throws on a missing wasm file, a failed download or a hash mismatch.
 */
export async function prepareTrackerAssets({
  outDir = join(web, "public", "mediapipe"),
  wasmDir = join(web, "node_modules", "@mediapipe", "tasks-vision", "wasm"),
  cacheFile = join(web, ".cache", "face_landmarker.task"),
  ...modelOpts
} = {}) {
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(join(outDir, "wasm"), { recursive: true });
  let wasmBytes = 0;
  for (const name of WASM_FILES) {
    const from = join(wasmDir, name);
    if (!existsSync(from)) throw new Error(`tracker-assets: ${from} is missing (run npm ci)`);
    copyFileSync(from, join(outDir, "wasm", name));
    wasmBytes += statSync(from).size;
  }
  const model = await verifiedModel(cacheFile, modelOpts);
  writeFileSync(join(outDir, "face_landmarker.task"), model);
  return { wasmBytes, modelBytes: model.length };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const r = await prepareTrackerAssets();
  console.log(`tracker-assets: wasm ${r.wasmBytes} bytes, model ${r.modelBytes} bytes -> web/public/mediapipe/`);
}

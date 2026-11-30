import { describe, expect, it } from "vitest";
import { imageSignatureOk, validateUploadFiles } from "./validate";

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);
const WEBP = new Uint8Array([0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50]);
const RANDOM = new Uint8Array([7, 200, 13, 99, 1, 2, 3, 4, 5, 6, 7, 8]);
const pack = JSON.stringify({ id: "x", name: "X", layers: [{ type: "sprite", src: "a.webp", anchor: "forehead" }] });

describe("imageSignatureOk", () => {
  it("accepts real PNG and WebP headers for their own extension", () => {
    expect(imageSignatureOk("a.png", PNG)).toBe(true);
    expect(imageSignatureOk("a.webp", WEBP)).toBe(true);
  });
  it("rejects random bytes, a PNG named .webp, and a header that is too short", () => {
    expect(imageSignatureOk("a.webp", RANDOM)).toBe(false);
    expect(imageSignatureOk("a.png", RANDOM)).toBe(false);
    expect(imageSignatureOk("a.webp", PNG)).toBe(false);
    expect(imageSignatureOk("a.png", PNG.slice(0, 4))).toBe(false);
  });
});

describe("validateUploadFiles with image bytes", () => {
  it("rejects an image whose first bytes are not that format", () => {
    const r = validateUploadFiles([
      { name: "lens.json", size: pack.length, text: pack },
      { name: "a.webp", size: 500, head: RANDOM },
    ]);
    expect(r.ok).toBe(false);
    expect(!r.ok && r.errors).toContain("a.webp: is not a real WebP image");
  });
});

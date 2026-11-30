import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { ANCHORS, FILTERS, MAX_LAYERS, validateLensPack, validateUploadFiles } from "./validate";

const imageName = fc.stringMatching(/^[a-z0-9-]{1,12}\.(png|webp)$/);
const hex = fc.stringMatching(/^#[0-9a-fA-F]{6}$/);
const sprite = fc.record({
  type: fc.constant("sprite" as const), src: imageName, anchor: fc.constantFrom(...ANCHORS),
  scale: fc.double({ min: 0.05, max: 10, noNaN: true }),
  offset: fc.tuple(fc.double({ min: -5, max: 5, noNaN: true }), fc.double({ min: -5, max: 5, noNaN: true })),
  rotate: fc.boolean(),
}, { requiredKeys: ["type", "src", "anchor"] });
const tint = fc.record({ type: fc.constant("tint" as const), color: hex, opacity: fc.double({ min: 0, max: 1, noNaN: true }) });
const filter = fc.record({ type: fc.constant("filter" as const), name: fc.constantFrom(...FILTERS) });
const layer = fc.oneof(sprite, tint, filter);

const validPack = fc.array(layer, { minLength: 1, maxLength: MAX_LAYERS }).chain((layers) =>
  fc.record({
    version: fc.constant(0 as const),
    id: fc.stringMatching(/^[a-z0-9-]{1,20}$/),
    name: fc.stringMatching(/^[A-Za-z][A-Za-z ]{0,20}$/),
    category: fc.constantFrom("Spooky", "Costume", "Retro", "Color"),
    layers: fc.constant(layers),
    triggers: fc.array(fc.record({
      on: fc.constantFrom("mouthOpen", "blink"), do: fc.constantFrom("show", "hide", "pulse"),
      layer: fc.integer({ min: 0, max: layers.length - 1 }),
    }), { maxLength: 4 }),
  }, { requiredKeys: ["version", "id", "name", "category", "layers"] }));

type Pack = Record<string, unknown> & { layers: Record<string, unknown>[] };
// One way to break a valid pack per case; every one must be rejected.
const breakers: ((p: Pack) => void)[] = [
  (p) => { p.version = 1; },
  (p) => { p.id = "Bad ID!"; },
  (p) => { p.name = ""; },
  (p) => { p.layers = []; },
  (p) => { p.layers = Array.from({ length: MAX_LAYERS + 1 }, () => ({ type: "filter", name: "glow" })); },
  (p) => { p.layers[0] = { type: "sprite", src: "../secret.png", anchor: "head" }; },
  (p) => { p.layers[0] = { type: "sprite", src: "a.gif", anchor: "head" }; },
  (p) => { p.layers[0] = { type: "sprite", src: "a.png", anchor: "ear" }; },
  (p) => { p.layers[0] = { type: "sprite", src: "a.png", anchor: "head", scale: 11 }; },
  (p) => { p.layers[0] = { type: "sprite", src: "a.png", anchor: "head", scale: 0 }; },
  (p) => { p.layers[0] = { type: "sprite", src: "a.png", anchor: "head", offset: [0, 6] }; },
  (p) => { p.layers[0] = { type: "sprite", src: "a.png", anchor: "head", offset: [0] }; },
  (p) => { p.layers[0] = { type: "sprite", src: "a.png", anchor: "head", rotate: "yes" }; },
  (p) => { p.layers[0] = { type: "tint", color: "blue", opacity: 0.2 }; },
  (p) => { p.layers[0] = { type: "tint", color: "#12345", opacity: 0.2 }; },
  (p) => { p.layers[0] = { type: "tint", color: "#123456", opacity: 1.01 }; },
  (p) => { p.layers[0] = { type: "tint", color: "#123456", opacity: -0.01 }; },
  (p) => { p.layers[0] = { type: "filter", name: "blur" }; },
  (p) => { p.layers[0] = { type: "video" }; },
  (p) => { p.triggers = [{ on: "smile", do: "show", layer: 0 }]; },
  (p) => { p.triggers = [{ on: "blink", do: "play", layer: 0 }]; },
  (p) => { p.triggers = [{ on: "blink", do: "show", layer: p.layers.length }]; },
  (p) => { p.triggers = [{ on: "blink", do: "show", layer: 0.5 }]; },
  (p) => { p.name = "<script>alert(1)</script>"; },
  (p) => { p.extra = { note: "JavaScript:alert(1)" }; },
];

describe("validateLensPack", () => {
  it("accepts every valid random pack", () => {
    fc.assert(fc.property(validPack, (p) => {
      const r = validateLensPack(p);
      expect(r).toEqual({ ok: true, pack: p });
    }), { numRuns: 100 });
  }, 30000);

  it("rejects a valid pack after any one field is pushed out of range", () => {
    fc.assert(fc.property(validPack, fc.integer({ min: 0, max: breakers.length - 1 }), (p, k) => {
      const broken = structuredClone(p) as unknown as Pack;
      breakers[k](broken);
      const r = validateLensPack(broken);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.errors.length).toBeGreaterThan(0);
    }), { numRuns: 150 });
  }, 30000);

  it("accepts the contract's example pack", () => {
    const pack = {
      version: 0, id: "ghost-001", name: "Ghost", category: "Spooky",
      layers: [
        { type: "sprite", src: "ghost-sheet.png", anchor: "head", scale: 1.4, offset: [0, -0.1] },
        { type: "tint", color: "#BFD8FF", opacity: 0.15 },
        { type: "filter", name: "scanlines" },
      ],
      triggers: [{ on: "mouthOpen", do: "show", layer: 0 }],
    };
    expect(validateLensPack(pack).ok).toBe(true);
  });

  it("rejects non-objects with a plain error", () => {
    for (const v of [null, 42, "x", [], undefined])
      expect(validateLensPack(v)).toEqual({ ok: false, errors: ["lens pack must be a JSON object"] });
  });
});

describe("validateUploadFiles", () => {
  const pack = JSON.stringify({ version: 0, id: "bat", name: "Bat", category: "Spooky",
    layers: [{ type: "sprite", src: "bat.png", anchor: "head" }] });

  it("accepts a lens.json with the images it names", () => {
    expect(validateUploadFiles([{ name: "lens.json", size: 200, text: pack }, { name: "bat.png", size: 5000 }]))
      .toEqual({ ok: true });
  });

  it("rejects more than 2 MB in total, and accepts exactly 2 MB", () => {
    const big = validateUploadFiles([{ name: "lens.json", size: 1000 }, { name: "a.png", size: 2 * 1024 * 1024 }]);
    expect(big).toEqual({ ok: false, errors: ["the lens pack is larger than 2 MB"] });
    expect(validateUploadFiles([{ name: "lens.json", size: 1024 }, { name: "a.png", size: 2 * 1024 * 1024 - 1024 }]).ok).toBe(true);
  });

  it("rejects other file types and unsafe names", () => {
    for (const name of ["x.svg", "x.js", "x.html", "../x.png", "X.png", "a b.png", "x.png.exe"]) {
      const r = validateUploadFiles([{ name: "lens.json", size: 10 }, { name, size: 10 }]);
      expect(r.ok, name).toBe(false);
    }
  });

  it("rejects script content in any text file", () => {
    for (const text of ['{"name":"<SCRIPT src=x>"}', '{"a":"javascript:alert(1)"}']) {
      const r = validateUploadFiles([{ name: "lens.json", size: 40, text }]);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.errors).toContain("lens.json: must not contain script content");
    }
  });

  it("needs exactly one JSON file, valid JSON and every named image", () => {
    expect(validateUploadFiles([])).toEqual({ ok: false, errors: ["no files were sent"] });
    expect(validateUploadFiles([{ name: "a.png", size: 1 }]).ok).toBe(false);
    expect(validateUploadFiles([{ name: "a.json", size: 1 }, { name: "b.json", size: 1 }]).ok).toBe(false);
    expect(validateUploadFiles([{ name: "lens.json", size: 3, text: "{x" }]))
      .toEqual({ ok: false, errors: ["lens.json: is not valid JSON"] });
    expect(validateUploadFiles([{ name: "lens.json", size: 200, text: pack }]))
      .toEqual({ ok: false, errors: ["image bat.png is named in the pack but was not sent"] });
  });
});

import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { validateLensPack } from "../lens/engine";
import { meetingKeyAction } from "./MeetingMode";
import { EXAMPLE_LENS_DIR, exampleFiles } from "./CreatorGuide";

const exampleDir = resolve(__dirname, "../../public", EXAMPLE_LENS_DIR);
const examplePack = JSON.parse(readFileSync(join(exampleDir, "lens.json"), "utf8"));

describe("example lens (web/public/examples/my-first-lens)", () => {
  it("is a valid lens pack v0 with its own id", () => {
    expect(validateLensPack(examplePack)).toEqual({ ok: true, pack: examplePack });
    expect(examplePack.id).toBe("my-first-lens");
  });
  it("download list is lens.json plus each sprite image, and every file exists", () => {
    expect(exampleFiles(examplePack)).toEqual(["lens.json", "my-first-lens.png"]);
    for (const f of exampleFiles(examplePack)) expect(statSync(join(exampleDir, f)).size).toBeGreaterThan(0);
  });
  it("folder holds only the files the download list names (no stray files)", () => {
    expect(readdirSync(exampleDir).sort()).toEqual(["lens.json", "my-first-lens.png"]);
  });
  it("stays inside the upload limits: under 2 MB, image names allowed", () => {
    const total = exampleFiles(examplePack).reduce((n, f) => n + statSync(join(exampleDir, f)).size, 0);
    expect(total).toBeLessThan(2 * 1024 * 1024);
    expect(exampleFiles(examplePack).filter((f) => f !== "lens.json").every((f) => /^[a-z0-9-]+\.(png|webp)$/.test(f))).toBe(true);
  });
});

describe("exampleFiles", () => {
  it("lists each sprite once, skips tint and filter layers", () => {
    const pack = { layers: [{ type: "sprite", src: "a.png" }, { type: "tint" }, { type: "sprite", src: "a.png" }, { type: "filter", name: "glow" }, { type: "sprite", src: "b.webp" }] };
    expect(exampleFiles(pack)).toEqual(["lens.json", "a.png", "b.webp"]);
  });
  it("a pack with no layers downloads only lens.json", () => {
    expect(exampleFiles({})).toEqual(["lens.json"]);
  });
});

describe("meetingKeyAction", () => {
  const base = { active: false, typing: false, dialogOpen: false, modifier: false };
  it("M enters meeting mode from the live view", () => {
    expect(meetingKeyAction("m", base)).toBe("enter");
    expect(meetingKeyAction("M", base)).toBe("enter");
  });
  it("Escape exits only while meeting mode is on", () => {
    expect(meetingKeyAction("Escape", { ...base, active: true })).toBe("exit");
    expect(meetingKeyAction("Escape", base)).toBe(null);
  });
  it("M does nothing while typing, while a dialog is open, with a modifier, or when already on", () => {
    expect(meetingKeyAction("m", { ...base, typing: true })).toBe(null);
    expect(meetingKeyAction("m", { ...base, dialogOpen: true })).toBe(null);
    expect(meetingKeyAction("m", { ...base, modifier: true })).toBe(null);
    expect(meetingKeyAction("m", { ...base, active: true })).toBe(null);
  });
  it("other keys do nothing", () => {
    expect(meetingKeyAction("n", base)).toBe(null);
    expect(meetingKeyAction("Enter", { ...base, active: true })).toBe(null);
  });
});

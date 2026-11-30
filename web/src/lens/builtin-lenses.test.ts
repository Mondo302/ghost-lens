import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { validateLensPack } from "./validate";

// Every built-in lens in lenses/ must pass the same validator the app uses at load time.
// The Kiro hook .kiro/hooks/validate-lens-pack.kiro.hook runs this on any lens.json save.
const LENSES = resolve(__dirname, "../../../lenses");
const ids = readdirSync(LENSES, { withFileTypes: true })
  .filter((d) => d.isDirectory() && existsSync(join(LENSES, d.name, "lens.json")))
  .map((d) => d.name);

describe("built-in lenses", () => {
  it("there are 12 of them", () => {
    expect(ids.sort()).toEqual([
      "cat-010", "devil-011", "frost-012", "ghost-001", "mummy-009", "neon-006", "pumpkin-002", "skeleton-004",
      "vampire-003", "web-007", "witch-005", "zombie-008",
    ]);
  });

  for (const id of ids) {
    it(`${id} passes validateLensPack and its sprites exist`, () => {
      const pack = JSON.parse(readFileSync(join(LENSES, id, "lens.json"), "utf8"));
      const result = validateLensPack(pack);
      expect(result.ok ? [] : result.errors).toEqual([]);
      for (const layer of pack.layers) {
        if (layer.type === "sprite") expect(existsSync(join(LENSES, id, layer.src))).toBe(true);
      }
    });
  }
});

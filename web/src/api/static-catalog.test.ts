import { describe, expect, it } from "vitest";
import { staticCatalog, staticMediaUrl } from "./static-catalog";
import type { Lens } from "./catalog";

const lens = (id: string, name: string, category: string): Lens => ({
  id,
  name,
  category,
  thumbnail: `/media/${id}/thumb.png`,
  pack: `/media/${id}/lens.json`,
  author: "t",
  license: "CC0",
  createdAt: "2026-11-30T00:00:00Z",
});
const all = [lens("ghost-001", "Ghost", "Spooky"), lens("neon-006", "Neon Glow", "Glow"), lens("web-007", "Web", "Spooky")];

describe("staticCatalog", () => {
  const c = staticCatalog(all);
  it("top keeps catalog order", () => {
    expect(c.top().map((l) => l.id)).toEqual(["ghost-001", "neon-006", "web-007"]);
  });
  it("categories have lowercase ids and counts, in first-seen order", () => {
    expect(c.categories()).toEqual([
      { id: "spooky", name: "Spooky", count: 2 },
      { id: "glow", name: "Glow", count: 1 },
    ]);
  });
  it("filters by category id, case-insensitive", () => {
    expect(c.byCategory("SPOOKY").map((l) => l.id)).toEqual(["ghost-001", "web-007"]);
    expect(c.byCategory("none")).toEqual([]);
  });
  it("searches name and category, case-insensitive", () => {
    expect(c.search("GHOST").map((l) => l.id)).toEqual(["ghost-001"]);
    expect(c.search("glow").map((l) => l.id)).toEqual(["neon-006"]);
    expect(c.search("spook").map((l) => l.id)).toEqual(["ghost-001", "web-007"]);
    expect(c.search("zzz")).toEqual([]);
  });
  it("an empty query returns everything", () => {
    expect(c.search("  ")).toHaveLength(3);
  });
});

describe("staticMediaUrl", () => {
  it("maps /media/ paths under the site base path", () => {
    expect(staticMediaUrl("/media/ghost-001/thumb.png", "/ghost-lens/")).toBe("/ghost-lens/lenses/ghost-001/thumb.png");
    expect(staticMediaUrl("/media/ghost-001/", "/")).toBe("/lenses/ghost-001/");
  });
  it("leaves absolute and blob URLs alone", () => {
    expect(staticMediaUrl("blob:http://x/abc", "/ghost-lens/")).toBe("blob:http://x/abc");
    expect(staticMediaUrl("https://cdn.example/a.png", "/")).toBe("https://cdn.example/a.png");
  });
});

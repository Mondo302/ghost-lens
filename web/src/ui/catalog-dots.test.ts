import { describe, expect, it } from "vitest";
import { categoryDot } from "./CatalogSheet";

describe("catalog category dots", () => {
  it("gives each shipped category its own colour", () => {
    const shipped = ["Spooky", "Costume", "Retro", "Color"].map(categoryDot);
    expect(new Set(shipped).size).toBe(4);
    expect(categoryDot("Spooky")).toBe("#FF8A1F");
  });
  it("matches regardless of case and falls back to a neutral dot for unknown categories", () => {
    expect(categoryDot("spooky")).toBe(categoryDot("Spooky"));
    expect(categoryDot("Something new")).toBe("#B9B2D6");
  });
});

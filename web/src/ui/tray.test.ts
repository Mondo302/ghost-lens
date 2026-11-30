import { describe, expect, it } from "vitest";
import type { Lens } from "../api/catalog";
import { upsertTray } from "./tray";

const lens = (id: string, name = id): Lens => ({
  id, name, category: "Fun", thumbnail: "t.png", pack: "p.json", author: "a", license: "MIT", createdAt: "2026-11-01",
});

describe("upsertTray (D5)", () => {
  it("puts a new lens first", () => {
    expect(upsertTray([lens("a"), lens("b")], lens("c")).map((l) => l.id)).toEqual(["c", "a", "b"]);
  });
  it("replaces an existing entry with the same id instead of keeping the old one", () => {
    const next = upsertTray([lens("a"), lens("local-x", "Old")], lens("local-x", "New"));
    expect(next.map((l) => `${l.id}:${l.name}`)).toEqual(["local-x:New", "a:a"]);
  });
  it("works on an empty tray", () => {
    expect(upsertTray([], lens("a")).map((l) => l.id)).toEqual(["a"]);
  });
});

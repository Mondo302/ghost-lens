import { afterEach, describe, expect, it, vi } from "vitest";

const catalog = [
  { id: "ghost", name: "Ghost", category: "Spooky", thumbnail: "lenses/ghost/thumb.png", pack: "lenses/ghost/lens.json",
    author: "a", license: "MIT", createdAt: "2026-11-01" },
];

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe("prefetchCatalog (D3, static mode)", () => {
  it("after a prefetch at page load, the tray still gets lenses when the network then drops", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(new Response(JSON.stringify(catalog), { status: 200 }));
    fetchMock.mockRejectedValue(new TypeError("network down"));
    vi.stubGlobal("fetch", fetchMock);
    const api = await import("./catalog");
    await api.prefetchCatalog().top; // page load, network up
    const top = await api.prefetchCatalog().top; // live view opens later, network down
    expect(top).toEqual({ data: [expect.objectContaining({ id: "ghost", name: "Ghost" })], offline: false });
    const cats = await api.prefetchCatalog().categories;
    expect(cats.data.map((c) => c.name)).toEqual(["Spooky"]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

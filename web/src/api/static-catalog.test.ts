import { describe, expect, it } from "vitest";
import fc from "fast-check";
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

// Copy of the server's rule (server/src/app.js, GET /vc/v1/explorer/scheduled and the catalog seed):
// seed stores scheduled?.from ?? null; the route keeps rows where both ends are non-null and
// from[0..10] <= today <= to[0..10], today being the UTC calendar date of now().
function serverIsScheduled(l: { scheduled?: { from?: unknown; to?: unknown } }, now: Date): boolean {
  const today = now.toISOString().slice(0, 10);
  const from = l.scheduled?.from ?? null;
  const to = l.scheduled?.to ?? null;
  if (from === null || to === null) return false;
  return String(from).slice(0, 10) <= today && today <= String(to).slice(0, 10);
}

describe("staticCatalog.scheduled", () => {
  const frost: Lens = { ...lens("frost-012", "Frost", "Seasonal"), scheduled: { from: "2026-12-01", to: "2027-01-31" } };
  const c = staticCatalog([...all, frost]);
  const ids = (d: string) => c.scheduled(new Date(d)).map((l) => l.id);

  it("includes a lens on the first day of its range", () => {
    expect(ids("2026-12-01T00:00:00Z")).toEqual(["frost-012"]);
  });
  it("includes a lens on the last day of its range, up to the last UTC second", () => {
    expect(ids("2027-01-31T23:59:59Z")).toEqual(["frost-012"]);
  });
  it("excludes a lens the day before and the day after its range", () => {
    expect(ids("2026-11-30T23:59:59Z")).toEqual([]);
    expect(ids("2027-02-01T00:00:00Z")).toEqual([]);
  });
  it("uses the UTC date, like the server: 00:30 in UTC+3 on Dec 1 is still Nov 30", () => {
    expect(ids("2026-12-01T00:30:00+03:00")).toEqual([]);
    expect(ids("2027-02-01T02:00:00+03:00")).toEqual(["frost-012"]);
  });
  it("ignores lenses with no range or with one end missing", () => {
    const half = { ...lens("half-1", "Half", "X"), scheduled: { from: "2026-01-01" } } as unknown as Lens;
    const other = { ...lens("half-2", "Half", "X"), scheduled: { to: "2099-01-01" } } as unknown as Lens;
    expect(staticCatalog([...all, half, other]).scheduled(new Date("2026-06-01T00:00:00Z"))).toEqual([]);
  });
  it("keeps catalog order and carries the scheduled field", () => {
    const early: Lens = { ...lens("a-1", "A", "X"), scheduled: { from: "2026-11-01", to: "2026-12-31" } };
    const got = staticCatalog([frost, ...all, early]).scheduled(new Date("2026-12-15T12:00:00Z"));
    expect(got.map((l) => l.id)).toEqual(["frost-012", "a-1"]);
    expect(got[0].scheduled).toEqual({ from: "2026-12-01", to: "2027-01-31" });
  });

  it("agrees with the server's rule for random ranges and dates", () => {
    const day = fc.date({ min: new Date("2025-01-01T00:00:00Z"), max: new Date("2028-12-31T23:59:59Z"), noInvalidDate: true });
    // Ends land within 2 days of "today" (so boundaries are hit often) or anywhere, written either as a
    // date or as a full ISO timestamp, as catalog authors might.
    const end = (now: Date) =>
      fc.oneof(fc.integer({ min: -2, max: 2 }).map((d) => new Date(now.getTime() + d * 86_400_000)), day).chain((d) =>
        fc.constantFrom(d.toISOString().slice(0, 10), d.toISOString()),
      );
    const sched = (now: Date) =>
      fc.oneof(
        fc.constant(undefined),
        fc.record({ from: end(now), to: end(now) }),
        fc.record({ from: end(now) }),
        fc.record({ to: end(now) }),
      );
    const input = day.chain((now) => fc.tuple(fc.constant(now), fc.array(sched(now), { maxLength: 6 })));
    fc.assert(
      fc.property(input, ([now, ranges]) => {
        const lenses = ranges.map((s, i) => ({ ...lens(`l-${i}`, `L${i}`, "X"), scheduled: s }) as Lens);
        const expected = lenses.filter((l) => serverIsScheduled(l, now)).map((l) => l.id);
        expect(staticCatalog(lenses).scheduled(now).map((l) => l.id)).toEqual(expected);
      }),
      { numRuns: 500 },
    );
  });
});

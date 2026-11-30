// Static catalog: the same answers as the server's explorer endpoints, computed in the browser
// from lenses/catalog.json. Used by the hosted demo (GitHub Pages), which has no server.
import type { Category, Lens } from "./catalog";

export function staticCatalog(lenses: Lens[]) {
  return {
    top: () => lenses.slice(),
    categories(): Category[] {
      const map = new Map<string, Category>();
      for (const l of lenses) {
        const id = l.category.toLowerCase();
        const c = map.get(id) ?? { id, name: l.category, count: 0 };
        c.count += 1;
        map.set(id, c);
      }
      return [...map.values()];
    },
    byCategory: (id: string) => lenses.filter((l) => l.category.toLowerCase() === id.toLowerCase()),
    search(query: string) {
      const q = query.trim().toLowerCase();
      return lenses.filter((l) => l.name.toLowerCase().includes(q) || l.category.toLowerCase().includes(q));
    },
  };
}

// catalog.json uses the server's /media/<id>/... paths; the built site serves them at <base>lenses/<id>/...
export function staticMediaUrl(path: string, base: string): string {
  if (/^(https?:|blob:|data:)/.test(path)) return path;
  const b = base.endsWith("/") ? base : `${base}/`;
  return b + "lenses/" + path.replace(/^\/media\//, "").replace(/^\//, "");
}

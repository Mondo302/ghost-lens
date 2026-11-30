// Typed client for the catalog API in docs/CONTRACT.md.
// Two modes, chosen at build time: API mode when VITE_API_URL is set (self-hosted server), static mode
// when it is unset or empty (the GitHub Pages demo: built-in lenses served from the site, no publishing).
import { staticCatalog, staticMediaUrl } from "./static-catalog";

export type Lens = {
  id: string;
  name: string;
  category: string;
  thumbnail: string;
  pack: string;
  author: string;
  license: string;
  createdAt: string;
  // Optional date range (inclusive, "YYYY-MM-DD", UTC) in which the lens shows in the Scheduled row.
  // Set in lenses/catalog.json; the server reads it but does not return it in its responses.
  scheduled?: { from: string; to: string };
  // A lens the person tried from their own files: kept in memory for this session only.
  local?: { pack: unknown; images: Record<string, string> };
};
export type Category = { id: string; name: string; count: number };
export type Result<T> = { data: T; offline: boolean };

export const API_URL: string = ((import.meta.env.VITE_API_URL as string | undefined) ?? "").replace(/\/+$/, "");
export const STATIC_MODE = API_URL === "";
const BASE = import.meta.env.BASE_URL;

let staticLoad: Promise<ReturnType<typeof staticCatalog>> | null = null;
function loadStatic() {
  staticLoad ??= fetch(BASE + "lenses/catalog.json")
    .then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json() as Promise<Lens[]>;
    })
    .then(staticCatalog)
    .catch((e: unknown) => {
      staticLoad = null; // allow a retry
      throw e;
    });
  return staticLoad;
}
async function fromStatic<T>(pick: (c: ReturnType<typeof staticCatalog>) => T, empty: T): Promise<Result<T>> {
  try {
    return { data: pick(await loadStatic()), offline: false };
  } catch {
    return { data: empty, offline: true };
  }
}
const CACHE_KEY = "ghost-lens:catalog:v1";

type Cache = { top: Lens[]; categories: Category[]; scheduled: Lens[] };

function readCache(): Cache {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (raw) return JSON.parse(raw) as Cache;
  } catch {
    /* storage blocked: fall through */
  }
  return { top: [], categories: [], scheduled: [] };
}
function writeCache(patch: Partial<Cache>) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ ...readCache(), ...patch }));
  } catch {
    /* storage blocked: cache is a convenience only */
  }
}

export const mediaUrl = (path: string) =>
  STATIC_MODE ? staticMediaUrl(path, BASE) : /^(https?:|blob:|data:)/.test(path) ? path : API_URL + path;

async function getJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(API_URL + path, init);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as T;
}

export async function health(): Promise<boolean> {
  if (STATIC_MODE) return (await fromStatic(() => true, false)).data;
  try {
    return (await getJson<{ ok: boolean }>("/health")).ok === true;
  } catch {
    return false;
  }
}

export async function getTop(): Promise<Result<Lens[]>> {
  if (STATIC_MODE) return fromStatic((c) => c.top(), []);
  try {
    const { lenses } = await getJson<{ lenses: Lens[] }>("/vc/v1/explorer/top");
    writeCache({ top: lenses });
    return { data: lenses, offline: false };
  } catch {
    return { data: readCache().top, offline: true };
  }
}

export async function getCategories(): Promise<Result<Category[]>> {
  if (STATIC_MODE) return fromStatic((c) => c.categories(), []);
  try {
    const { categories } = await getJson<{ categories: Category[] }>("/vc/v1/explorer/categories");
    writeCache({ categories });
    return { data: categories, offline: false };
  } catch {
    return { data: readCache().categories, offline: true };
  }
}

export async function getCategoryLenses(category: string): Promise<Result<Lens[]>> {
  if (STATIC_MODE) return fromStatic((c) => c.byCategory(category), []);
  try {
    const q = encodeURIComponent(category);
    const { lenses } = await getJson<{ lenses: Lens[] }>(`/vc/v1/explorer/category/lenses?category=${q}`);
    return { data: lenses, offline: false };
  } catch {
    const c = category.toLowerCase();
    return { data: readCache().top.filter((l) => l.category.toLowerCase() === c), offline: true };
  }
}

export async function search(query: string): Promise<Result<Lens[]>> {
  if (STATIC_MODE) return fromStatic((c) => c.search(query), []);
  try {
    const { lenses } = await getJson<{ lenses: Lens[] }>("/vc/v1/explorer/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query }),
    });
    return { data: lenses, offline: false };
  } catch {
    const q = query.toLowerCase();
    return {
      data: readCache().top.filter((l) => l.name.toLowerCase().includes(q) || l.category.toLowerCase().includes(q)),
      offline: true,
    };
  }
}

export async function getScheduled(): Promise<Result<Lens[]>> {
  if (STATIC_MODE) return fromStatic((c) => c.scheduled(), []);
  try {
    const { lenses } = await getJson<{ lenses: Lens[] }>("/vc/v1/explorer/scheduled");
    writeCache({ scheduled: lenses });
    return { data: lenses, offline: false };
  } catch {
    return { data: readCache().scheduled, offline: true };
  }
}

// Started once at page load (App.tsx) so the live view's tray and the catalog sheet can list lenses even when
// the network drops later or the face tracker fails. Static mode keeps the loaded catalog.json in memory; API
// mode writes the localStorage cache. A load that came back offline is retried on the next call.
let prefetched: { top: Promise<Result<Lens[]>>; categories: Promise<Result<Category[]>> } | null = null;
export function prefetchCatalog() {
  if (!prefetched) {
    const p = { top: getTop(), categories: getCategories() };
    prefetched = p;
    void Promise.all([p.top, p.categories]).then(([t, c]) => {
      if ((t.offline || c.offline) && prefetched === p) prefetched = null;
    });
  }
  return prefetched;
}

export type UploadResult = { ok: true; lens: Lens } | { ok: false; error: string };

export async function uploadLens(pack: File, images: File[]): Promise<UploadResult> {
  if (STATIC_MODE) return { ok: false, error: "This demo has no server, so lenses cannot be published." };
  const form = new FormData();
  form.append("pack", pack, "lens.json");
  for (const img of images) form.append(img.name, img, img.name);
  try {
    const res = await fetch(API_URL + "/vc/v1/import/lens", { method: "POST", body: form });
    if (res.status === 201) return { ok: true, lens: ((await res.json()) as { lens: Lens }).lens };
    if (res.status === 413) return { ok: false, error: "The pack is larger than 2 MB. Shrink the images and try again." };
    try {
      const body = (await res.json()) as { error?: string };
      if (body.error) return { ok: false, error: body.error };
    } catch {
      /* not JSON */
    }
    return { ok: false, error: `The catalog refused the pack (HTTP ${res.status}).` };
  } catch {
    return { ok: false, error: "The catalog is offline, so the pack was not published. Try again when it is back." };
  }
}

export async function reportLens(id: string, reason: string): Promise<boolean> {
  if (STATIC_MODE) return false;
  try {
    const res = await fetch(API_URL + "/vc/v1/reporting/lens", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, reason }),
    });
    return res.status === 202;
  } catch {
    return false;
  }
}

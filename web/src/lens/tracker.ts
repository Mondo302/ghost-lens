// Face tracker creation with a GPU -> CPU fallback. `make` builds a tracker for one delegate.
export type Delegate = "GPU" | "CPU";

export async function createWithFallback<T>(make: (delegate: Delegate) => Promise<T>): Promise<{ tracker: T; delegate: Delegate }> {
  try {
    return { tracker: await make("GPU"), delegate: "GPU" };
  } catch {
    return { tracker: await make("CPU"), delegate: "CPU" };
  }
}

/** Where the tracker's wasm folder and model file are loaded from. */
export type TrackerSource = { wasm: string; model: string };

/**
 * Tries each source in order (self-hosted first, CDN second) and returns the first tracker that loads,
 * plus the factory bound to that source, so a later CPU rebuild uses the same files.
 * A source fails only when both GPU and CPU fail on it. Rejects with the last source's error.
 */
export async function createFromSources<T>(
  sources: readonly TrackerSource[],
  makeFor: (source: TrackerSource) => (delegate: Delegate) => Promise<T>,
): Promise<{ tracker: T; delegate: Delegate; source: TrackerSource; make: (delegate: Delegate) => Promise<T> }> {
  if (sources.length === 0) throw new Error("no tracker sources");
  let last: unknown;
  for (const source of sources) {
    const make = makeFor(source);
    try {
      return { ...(await createWithFallback(make)), source, make };
    } catch (e) {
      last = e;
    }
  }
  throw last;
}

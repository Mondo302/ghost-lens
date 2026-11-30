// Face tracker creation with a GPU -> CPU fallback. `make` builds a tracker for one delegate.
export type Delegate = "GPU" | "CPU";

export async function createWithFallback<T>(make: (delegate: Delegate) => Promise<T>): Promise<{ tracker: T; delegate: Delegate }> {
  try {
    return { tracker: await make("GPU"), delegate: "GPU" };
  } catch {
    return { tracker: await make("CPU"), delegate: "CPU" };
  }
}

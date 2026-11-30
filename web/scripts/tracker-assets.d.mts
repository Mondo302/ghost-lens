export const MODEL_URL: string;
export const MODEL_SHA256: string;
export const WASM_FILES: string[];
export function prepareTrackerAssets(opts?: {
  outDir?: string; wasmDir?: string; cacheFile?: string;
  url?: string; expected?: string; fetchImpl?: (url: string) => Promise<{ ok: boolean; status: number; arrayBuffer(): Promise<ArrayBuffer> }>;
}): Promise<{ wasmBytes: number; modelBytes: number }>;

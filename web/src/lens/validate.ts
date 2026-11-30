// Lens pack format v0 validator (docs/CONTRACT.md, "Lens pack format v0").
// Pure: no DOM, no network. The server may mirror this file's rules.

export const ANCHORS = [
  "head", "forehead", "eyes", "leftEye", "rightEye", "nose", "mouth", "chin",
  "frame-top-left", "frame-top-right",
] as const;
export type Anchor = (typeof ANCHORS)[number];
export type FaceAnchor = Exclude<Anchor, "frame-top-left" | "frame-top-right">;

export const FILTERS = ["scanlines", "glow", "glitch", "grayscale", "green-grade", "pale"] as const;
export type FilterName = (typeof FILTERS)[number];

export const TRIGGER_ON = ["mouthOpen", "blink"] as const;
export const TRIGGER_DO = ["show", "hide", "pulse"] as const;

export type SpriteLayer = {
  type: "sprite";
  src: string;
  anchor: Anchor;
  scale?: number;
  offset?: [number, number];
  rotate?: boolean;
};
export type TintLayer = { type: "tint"; color: string; opacity: number };
export type FilterLayer = { type: "filter"; name: FilterName };
export type Layer = SpriteLayer | TintLayer | FilterLayer;
export type Trigger = { on: (typeof TRIGGER_ON)[number]; do: (typeof TRIGGER_DO)[number]; layer: number };
export type LensPack = {
  version: 0;
  id: string;
  name: string;
  category: string;
  layers: Layer[];
  triggers?: Trigger[];
};

// Limits. The contract fixes MAX_LAYERS, the image pattern and the upload size;
// the numeric ranges for scale/offset and the string lengths are ours (reported to the lead).
export const MAX_LAYERS = 8;
export const MAX_TRIGGERS = 16;
export const SCALE_MIN = 0.05;
export const SCALE_MAX = 10;
export const OFFSET_LIMIT = 5;
export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;
export const IMAGE_NAME = /^[a-z0-9-]+\.(png|webp)$/;
export const JSON_NAME = /^[a-z0-9-]+\.json$/;
export const PACK_ID = /^[a-z0-9-]{1,64}$/;
export const HEX_COLOR = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const SCRIPT_LIKE = /<script|javascript:/i;

export type ValidationResult = { ok: true; pack: LensPack } | { ok: false; errors: string[] };

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const isFiniteNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const includes = <T extends string>(list: readonly T[], v: unknown): v is T =>
  typeof v === "string" && (list as readonly string[]).includes(v);

/** True if any string anywhere in the value (keys included) looks like script. */
export function containsScript(v: unknown, depth = 0): boolean {
  if (depth > 32) return true; // absurd nesting is rejected, not walked
  if (typeof v === "string") return SCRIPT_LIKE.test(v);
  if (Array.isArray(v)) return v.some((x) => containsScript(x, depth + 1));
  if (isObj(v)) return Object.entries(v).some(([k, x]) => SCRIPT_LIKE.test(k) || containsScript(x, depth + 1));
  return false;
}

function shortText(v: unknown, max: number): v is string {
  return typeof v === "string" && v.trim().length > 0 && v.length <= max;
}

function checkLayer(l: unknown, i: number, errors: string[]): void {
  const at = `layers[${i}]`;
  if (!isObj(l)) { errors.push(`${at} must be an object`); return; }
  if (l.type === "sprite") {
    if (typeof l.src !== "string" || !IMAGE_NAME.test(l.src)) errors.push(`${at}.src must match [a-z0-9-]+.(png|webp)`);
    if (!includes(ANCHORS, l.anchor)) errors.push(`${at}.anchor is not a known anchor`);
    if (l.scale !== undefined && !(isFiniteNum(l.scale) && l.scale >= SCALE_MIN && l.scale <= SCALE_MAX))
      errors.push(`${at}.scale must be a number from ${SCALE_MIN} to ${SCALE_MAX}`);
    if (l.offset !== undefined) {
      const o = l.offset;
      const good = Array.isArray(o) && o.length === 2 &&
        o.every((n) => isFiniteNum(n) && Math.abs(n) <= OFFSET_LIMIT);
      if (!good) errors.push(`${at}.offset must be [x, y] with each between -${OFFSET_LIMIT} and ${OFFSET_LIMIT}`);
    }
    if (l.rotate !== undefined && typeof l.rotate !== "boolean") errors.push(`${at}.rotate must be true or false`);
  } else if (l.type === "tint") {
    if (typeof l.color !== "string" || !HEX_COLOR.test(l.color)) errors.push(`${at}.color must be a hex color like #BFD8FF`);
    if (!(isFiniteNum(l.opacity) && l.opacity >= 0 && l.opacity <= 1)) errors.push(`${at}.opacity must be from 0 to 1`);
  } else if (l.type === "filter") {
    if (!includes(FILTERS, l.name)) errors.push(`${at}.name must be one of ${FILTERS.join(", ")}`);
  } else {
    errors.push(`${at}.type must be sprite, tint or filter`);
  }
}

export function validateLensPack(json: unknown): ValidationResult {
  const errors: string[] = [];
  if (!isObj(json)) return { ok: false, errors: ["lens pack must be a JSON object"] };
  if (containsScript(json)) errors.push("lens pack must not contain script content");
  if (json.version !== 0) errors.push("version must be 0");
  if (typeof json.id !== "string" || !PACK_ID.test(json.id)) errors.push("id must be 1-64 characters of a-z, 0-9 and -");
  if (!shortText(json.name, 60)) errors.push("name must be 1-60 characters");
  if (!shortText(json.category, 40)) errors.push("category must be 1-40 characters");

  const layers = json.layers;
  if (!Array.isArray(layers) || layers.length === 0) errors.push("layers must be a non-empty list");
  else if (layers.length > MAX_LAYERS) errors.push(`at most ${MAX_LAYERS} layers`);
  else layers.forEach((l, i) => checkLayer(l, i, errors));

  if (json.triggers !== undefined) {
    const t = json.triggers;
    if (!Array.isArray(t)) errors.push("triggers must be a list");
    else if (t.length > MAX_TRIGGERS) errors.push(`at most ${MAX_TRIGGERS} triggers`);
    else t.forEach((tr, i) => {
      const at = `triggers[${i}]`;
      if (!isObj(tr)) { errors.push(`${at} must be an object`); return; }
      if (!includes(TRIGGER_ON, tr.on)) errors.push(`${at}.on must be mouthOpen or blink`);
      if (!includes(TRIGGER_DO, tr.do)) errors.push(`${at}.do must be show, hide or pulse`);
      const n = Array.isArray(layers) ? layers.length : 0;
      if (!(Number.isInteger(tr.layer) && (tr.layer as number) >= 0 && (tr.layer as number) < n))
        errors.push(`${at}.layer must point at an existing layer`);
    });
  }
  return errors.length ? { ok: false, errors } : { ok: true, pack: json as unknown as LensPack };
}

/** head: the file's first bytes (12 are enough). When given for an image, its signature must match the extension. */
export type UploadFile = { name: string; size: number; text?: string; head?: Uint8Array };

const PNG_SIG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const startsWith = (b: Uint8Array, sig: number[], at = 0) => b.length >= at + sig.length && sig.every((v, i) => b[at + i] === v);

/** True when the first bytes are a PNG (for .png) or a RIFF....WEBP header (for .webp). */
export function imageSignatureOk(name: string, head: Uint8Array): boolean {
  if (/\.png$/i.test(name)) return startsWith(head, PNG_SIG);
  if (/\.webp$/i.test(name)) return startsWith(head, [0x52, 0x49, 0x46, 0x46]) && startsWith(head, [0x57, 0x45, 0x42, 0x50], 8);
  return false;
}
export type UploadResult = { ok: true } | { ok: false; errors: string[] };

/**
 * Upload rules (contract): only one .json plus .png/.webp images named [a-z0-9-]+,
 * total <= 2 MB, no script content. When the JSON text is given, the pack itself is
 * validated and every sprite image it names must be among the files.
 */
export function validateUploadFiles(files: UploadFile[]): UploadResult {
  const errors: string[] = [];
  if (!Array.isArray(files) || files.length === 0) return { ok: false, errors: ["no files were sent"] };
  let total = 0;
  const jsons: UploadFile[] = [];
  const images = new Set<string>();
  for (const f of files) {
    if (!Number.isFinite(f.size) || f.size < 0) { errors.push(`${f.name}: size is not valid`); continue; }
    total += f.size;
    if (JSON_NAME.test(f.name)) jsons.push(f);
    else if (IMAGE_NAME.test(f.name)) {
      images.add(f.name);
      if (f.head !== undefined && !imageSignatureOk(f.name, f.head))
        errors.push(`${f.name}: is not a real ${/\.png$/i.test(f.name) ? "PNG" : "WebP"} image`);
    }
    else errors.push(`${f.name}: only .json, .png and .webp files named with a-z, 0-9 and - are allowed`);
    if (f.text !== undefined && SCRIPT_LIKE.test(f.text)) errors.push(`${f.name}: must not contain script content`);
  }
  if (total > MAX_UPLOAD_BYTES) errors.push("the lens pack is larger than 2 MB");
  if (jsons.length !== 1) errors.push("send exactly one lens.json file");
  const pack = jsons[0];
  if (jsons.length === 1 && pack.text !== undefined) {
    let parsed: unknown;
    try { parsed = JSON.parse(pack.text); } catch { errors.push(`${pack.name}: is not valid JSON`); }
    if (parsed !== undefined) {
      const r = validateLensPack(parsed);
      if (!r.ok) errors.push(...r.errors);
      else for (const l of r.pack.layers)
        if (l.type === "sprite" && !images.has(l.src)) errors.push(`image ${l.src} is named in the pack but was not sent`);
    }
  }
  return errors.length ? { ok: false, errors } : { ok: true };
}

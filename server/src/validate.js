// Lens pack v0 validator for uploads. Mirrors docs/CONTRACT.md "Lens pack format v0".
// Written for the server on purpose: it does not import from web/.

export const ANCHORS = ["head", "forehead", "eyes", "leftEye", "rightEye", "nose", "mouth", "chin", "frame-top-left", "frame-top-right"];
export const FILTERS = ["scanlines", "glow", "glitch", "grayscale", "green-grade", "pale"];
export const TRIGGER_ON = ["mouthOpen", "blink"];
export const TRIGGER_DO = ["show", "hide", "pulse"];
export const IMAGE_NAME = /^[a-z0-9-]+\.(png|webp)$/;
export const MAX_LAYERS = 8;

const isNum = (v) => typeof v === "number" && Number.isFinite(v);
const isStr = (v, max = 80) => typeof v === "string" && v.trim().length > 0 && v.length <= max;

/**
 * @param {unknown} json parsed lens.json
 * @returns {{ ok: true, pack: any } | { ok: false, errors: string[] }}
 */
export function validateLensPack(json) {
  const errors = [];
  if (!json || typeof json !== "object" || Array.isArray(json)) return { ok: false, errors: ["The lens pack must be a JSON object."] };
  const p = /** @type {any} */ (json);
  if (p.version !== 0) errors.push("The lens pack version must be 0.");
  if (!isStr(p.name, 60)) errors.push("The lens needs a name of 1 to 60 characters.");
  if (!isStr(p.category, 40)) errors.push("The lens needs a category of 1 to 40 characters.");
  if (p.id !== undefined && typeof p.id !== "string") errors.push("The lens id must be text.");
  if (!Array.isArray(p.layers) || p.layers.length === 0) errors.push("The lens needs at least one layer.");
  else if (p.layers.length > MAX_LAYERS) errors.push(`A lens can have at most ${MAX_LAYERS} layers.`);
  else p.layers.forEach((l, i) => errors.push(...layerErrors(l, i)));
  if (p.triggers !== undefined) {
    if (!Array.isArray(p.triggers)) errors.push("Triggers must be a list.");
    else p.triggers.forEach((t, i) => {
      const n = `Trigger ${i + 1}`;
      if (!t || typeof t !== "object") return errors.push(`${n} must be an object.`);
      if (!TRIGGER_ON.includes(t.on)) errors.push(`${n} must use "on" of ${TRIGGER_ON.join(", ")}.`);
      if (!TRIGGER_DO.includes(t.do)) errors.push(`${n} must use "do" of ${TRIGGER_DO.join(", ")}.`);
      const count = Array.isArray(p.layers) ? p.layers.length : 0;
      if (!Number.isInteger(t.layer) || t.layer < 0 || t.layer >= count) errors.push(`${n} points to a layer that does not exist.`);
    });
  }
  if (p.scheduled !== undefined) {
    const s = p.scheduled;
    if (!s || typeof s !== "object" || isNaN(Date.parse(s.from)) || isNaN(Date.parse(s.to))) errors.push("The scheduled range needs valid from and to dates.");
  }
  return errors.length ? { ok: false, errors } : { ok: true, pack: p };
}

function layerErrors(l, i) {
  const n = `Layer ${i + 1}`;
  if (!l || typeof l !== "object") return [`${n} must be an object.`];
  const e = [];
  if (l.type === "sprite") {
    if (typeof l.src !== "string" || !IMAGE_NAME.test(l.src)) e.push(`${n} needs a src image name made of a-z, 0-9 and dashes, ending in .png or .webp.`);
    if (!ANCHORS.includes(l.anchor)) e.push(`${n} has an unknown anchor.`);
    if (l.scale !== undefined && (!isNum(l.scale) || l.scale <= 0 || l.scale > 10)) e.push(`${n} needs a scale between 0 and 10.`);
    if (l.offset !== undefined && !(Array.isArray(l.offset) && l.offset.length === 2 && l.offset.every(isNum))) e.push(`${n} needs an offset of two numbers.`);
    if (l.rotate !== undefined && typeof l.rotate !== "boolean") e.push(`${n} rotate must be true or false.`);
  } else if (l.type === "tint") {
    if (typeof l.color !== "string" || !/^#[0-9a-fA-F]{6}$/.test(l.color)) e.push(`${n} needs a color like #BFD8FF.`);
    if (l.opacity !== undefined && (!isNum(l.opacity) || l.opacity < 0 || l.opacity > 1)) e.push(`${n} needs an opacity between 0 and 1.`);
  } else if (l.type === "filter") {
    if (!FILTERS.includes(l.name)) e.push(`${n} has an unknown filter name.`);
  } else e.push(`${n} has an unknown type; use sprite, tint or filter.`);
  return e;
}

/** True when the raw JSON text carries script-like content anywhere. */
export function hasScriptContent(text) {
  return /<script|javascript:/i.test(text);
}

/** PNG or WebP magic bytes check. */
export function isImageBytes(buf, name) {
  if (name.endsWith(".png")) return buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  if (name.endsWith(".webp")) return buf.length >= 12 && buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP";
  return false;
}

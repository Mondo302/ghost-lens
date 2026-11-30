// Self-check for the built-in lenses. Exit code 1 on any failure.
// Checks: every lens.json parses and follows pack format v0; every sprite src exists and is a PNG;
// each lens folder's shipped files (excluding art/) total < 2 MB; catalog ids match folders; banned words absent.
import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const IDS = ["ghost-001", "pumpkin-002", "vampire-003", "skeleton-004", "witch-005", "neon-006", "web-007", "zombie-008",
  "mummy-009", "cat-010", "devil-011", "frost-012"];
const ANCHORS = ["head", "forehead", "eyes", "leftEye", "rightEye", "nose", "mouth", "chin", "frame-top-left", "frame-top-right"];
const FILTERS = ["scanlines", "glow", "glitch", "grayscale", "green-grade", "pale"];
const BANNED = new RegExp(["sn", "ap"].join(""), "i"); // brand word kept out of every lens file
const errors = [];
const fail = (m) => errors.push(m);
let passed = 0;
const ok = () => passed++;

const folders = readdirSync(ROOT).filter((d) => /^[a-z]+-\d{3}$/.test(d) && statSync(ROOT + d).isDirectory());
if (JSON.stringify([...folders].sort()) === JSON.stringify([...IDS].sort())) ok(); else fail(`folders ${folders} != contract ids`);

for (const id of IDS) {
  const dir = `${ROOT}${id}/`;
  let pack;
  try { pack = JSON.parse(readFileSync(dir + "lens.json", "utf8")); ok(); } catch (e) { fail(`${id}: lens.json does not parse (${e.message})`); continue; }
  if (pack.version === 0 && pack.id === id && typeof pack.name === "string" && typeof pack.category === "string") ok();
  else fail(`${id}: bad header`);
  if (Array.isArray(pack.layers) && pack.layers.length >= 1 && pack.layers.length <= 8) ok(); else fail(`${id}: layers count`);
  pack.layers.forEach((l, i) => {
    if (l.type === "sprite") {
      if (!/^[a-z0-9-]+\.(png|webp)$/.test(l.src)) fail(`${id}[${i}]: bad src name ${l.src}`);
      else if (!existsSync(dir + l.src)) fail(`${id}[${i}]: missing ${l.src}`);
      else if (readFileSync(dir + l.src).subarray(1, 4).toString() !== "PNG") fail(`${id}[${i}]: ${l.src} not a PNG`);
      else ok();
      if (!ANCHORS.includes(l.anchor)) fail(`${id}[${i}]: bad anchor ${l.anchor}`); else ok();
      if (!(typeof l.scale === "number" && l.scale > 0)) fail(`${id}[${i}]: bad scale`);
      if (!(Array.isArray(l.offset) && l.offset.length === 2 && l.offset.every(Number.isFinite))) fail(`${id}[${i}]: bad offset`);
    } else if (l.type === "tint") {
      if (!/^#[0-9A-Fa-f]{6}$/.test(l.color) || !(l.opacity >= 0 && l.opacity <= 1)) fail(`${id}[${i}]: bad tint`); else ok();
    } else if (l.type === "filter") {
      if (!FILTERS.includes(l.name)) fail(`${id}[${i}]: bad filter ${l.name}`); else ok();
    } else fail(`${id}[${i}]: unknown type ${l.type}`);
  });
  for (const t of pack.triggers ?? []) {
    if (!["mouthOpen", "blink"].includes(t.on) || !["show", "hide", "pulse"].includes(t.do) || !pack.layers[t.layer]) fail(`${id}: bad trigger ${JSON.stringify(t)}`);
    else ok();
  }
  if (existsSync(dir + "thumb.png")) ok(); else fail(`${id}: missing thumb.png`);
  // Size and file rules apply to what ships (the upload format), so art/ sources are excluded.
  const shipped = readdirSync(dir).filter((f) => f !== "art");
  const bytes = shipped.reduce((s, f) => s + statSync(dir + f).size, 0);
  if (bytes < 2 * 1024 * 1024) ok(); else fail(`${id}: ${bytes} bytes >= 2 MB`);
  const stray = shipped.filter((f) => !/\.(json|png|webp)$/.test(f));
  if (stray.length) fail(`${id}: non-pack files ${stray}`); else ok();
  for (const f of [...shipped.filter((f) => f.endsWith(".json")), ...readdirSync(dir + "art").map((f) => "art/" + f)]) {
    const text = readFileSync(dir + f, "utf8");
    if (BANNED.test(text) || /<script|javascript:/i.test(text)) fail(`${id}/${f}: banned content`);
  }
  console.log(`${id}: ${(bytes / 1024).toFixed(1)} KB shipped`);
}

let catalog;
try { catalog = JSON.parse(readFileSync(ROOT + "catalog.json", "utf8")); ok(); } catch (e) { fail(`catalog.json: ${e.message}`); }
if (catalog) {
  const ids = catalog.map((c) => c.id);
  if (JSON.stringify(ids.sort()) === JSON.stringify([...IDS].sort())) ok(); else fail(`catalog ids ${ids}`);
  for (const c of catalog) {
    const keys = Object.keys(c).filter((k) => k !== "scheduled").sort().join(",");
    const day = /^\d{4}-\d{2}-\d{2}$/;
    if (keys !== "author,category,createdAt,id,license,name,pack,thumbnail") fail(`catalog ${c.id}: keys ${keys}`);
    else if ("scheduled" in c && !(day.test(c.scheduled?.from) && day.test(c.scheduled?.to) && c.scheduled.from <= c.scheduled.to)) fail(`catalog ${c.id}: bad scheduled ${JSON.stringify(c.scheduled)}`);
    else if (c.thumbnail !== `/media/${c.id}/thumb.png` || c.pack !== `/media/${c.id}/lens.json` || c.license !== "CC0" || c.author !== "Ghost Lens team") fail(`catalog ${c.id}: values`);
    else ok();
  }
}

console.log(`\n${passed} checks passed, ${errors.length} failed`);
errors.forEach((e) => console.log("FAIL " + e));
process.exit(errors.length ? 1 : 0);

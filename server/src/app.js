// Ghost Lens catalog server. Route layout follows the community catalog server's
// /vc/v1/explorer/* paths (credited in NOTICE.md); the code here is original.
import express from "express";
import cors from "cors";
import multer from "multer";
import { DatabaseSync } from "node:sqlite";
import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { validateLensPack, hasScriptContent, isImageBytes, IMAGE_NAME } from "./validate.js";

export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;
const SAFE_ID = /^[a-z0-9][a-z0-9-]{0,80}$/;
const SAFE_FILE = /^[a-z0-9][a-z0-9-]*\.(png|webp|json)$/;

// MediaPipe loads its wasm loader and wasm from jsDelivr and the face model from Google Storage
// (web/src/lens/engine.ts); everything else is same origin.
export const CSP = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval' https://cdn.jsdelivr.net",
  "connect-src 'self' https://cdn.jsdelivr.net https://storage.googleapis.com",
  "img-src 'self' data: blob:",
  "media-src 'self' blob: mediastream:",
  "worker-src 'self' blob:",
  "style-src 'self'",
  "style-src-attr 'unsafe-inline'",
  "font-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");
const SECURITY_HEADERS = {
  "Content-Security-Policy": CSP,
  "Permissions-Policy": "camera=(self), microphone=(), geolocation=()",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Cross-Origin-Opener-Policy": "same-origin",
};

export const slug = (s) =>
  String(s).toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "lens";

/**
 * @param {{ lensesDir: string, dataDir: string, webOrigin?: string, uploadsPerHour?: number,
 *           now?: () => Date, log?: (m: string) => void,
 *           production?: boolean, webDist?: string, trustCf?: boolean }} opts
 *   production: send CSP and the other security headers.
 *   webDist: serve this built web client (same origin) with an SPA fallback, if the folder exists.
 *   trustCf: take the client IP from CF-Connecting-IP (only behind Cloudflare Tunnel, where the
 *            app listens on 127.0.0.1 and nobody else can reach it).
 */
export function createApp(opts) {
  const { lensesDir, dataDir } = opts;
  const now = opts.now ?? (() => new Date());
  const log = opts.log ?? ((m) => console.log(m));
  const uploadsPerHour = opts.uploadsPerHour ?? 10;
  const uploadsDir = path.join(dataDir, "uploads");
  const clientIp = (req) => (opts.trustCf && req.get("cf-connecting-ip")?.trim()) || req.ip || "unknown";
  fs.mkdirSync(uploadsDir, { recursive: true });

  const db = new DatabaseSync(path.join(dataDir, "catalog.db"));
  db.exec(`
    CREATE TABLE IF NOT EXISTS lenses (
      seq INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT UNIQUE NOT NULL, name TEXT NOT NULL, category TEXT NOT NULL,
      thumbnail TEXT, author TEXT, license TEXT, created_at TEXT NOT NULL, builtin INTEGER NOT NULL,
      sched_from TEXT, sched_to TEXT);
    CREATE TABLE IF NOT EXISTS reports (
      seq INTEGER PRIMARY KEY AUTOINCREMENT, lens_id TEXT NOT NULL, reason TEXT NOT NULL, ip TEXT, created_at TEXT NOT NULL);
    DELETE FROM lenses WHERE builtin = 1;`);
  const insert = db.prepare(`INSERT OR REPLACE INTO lenses
    (id,name,category,thumbnail,author,license,created_at,builtin,sched_from,sched_to) VALUES (?,?,?,?,?,?,?,?,?,?)`);

  // Seed built-ins from lenses/catalog.json. A missing or broken file means 0 built-ins, never a crash.
  const builtinIds = new Set();
  try {
    const raw = JSON.parse(fs.readFileSync(path.join(lensesDir, "catalog.json"), "utf8"));
    const list = Array.isArray(raw) ? raw : Array.isArray(raw?.lenses) ? raw.lenses : [];
    for (const l of list) {
      if (!l || !SAFE_ID.test(l.id ?? "") || typeof l.name !== "string" || typeof l.category !== "string") {
        log("catalog: skipped an entry without a valid id, name or category");
        continue;
      }
      insert.run(l.id, l.name, l.category, l.thumbnail ?? `/media/${l.id}/thumb.png`, l.author ?? "Ghost Lens team",
        l.license ?? "CC0", l.createdAt ?? "2026-11-30T00:00:00Z", 1, l.scheduled?.from ?? null, l.scheduled?.to ?? null);
      builtinIds.add(l.id);
    }
    log(`catalog: seeded ${builtinIds.size} built-in lenses`);
  } catch (err) {
    log(`catalog: could not read ${path.join(lensesDir, "catalog.json")} (${err.code ?? err.message}); starting with 0 built-in lenses`);
  }

  const toLens = (r) => ({
    id: r.id, name: r.name, category: r.category, thumbnail: r.thumbnail, pack: `/media/${r.id}/lens.json`,
    author: r.author, license: r.license, createdAt: r.created_at,
    // Same optional field the static catalog carries, so both modes return the same Lens shape.
    ...(r.sched_from && r.sched_to ? { scheduled: { from: String(r.sched_from), to: String(r.sched_to) } } : {}),
  });
  // Built-ins first in catalog order, then uploads newest first.
  const ORDER = "ORDER BY builtin DESC, CASE WHEN builtin = 1 THEN seq END ASC, created_at DESC, seq DESC";
  const all = () => db.prepare(`SELECT * FROM lenses ${ORDER}`).all();

  const app = express();
  app.disable("x-powered-by");
  const origins = (opts.webOrigin ?? "http://localhost:5173").split(",").map((s) => s.trim()).filter(Boolean);
  app.use(cors({ origin: origins }));
  app.use((_req, res, next) => { res.set("X-Content-Type-Options", "nosniff"); next(); });
  if (opts.production) app.use((_req, res, next) => { res.set(SECURITY_HEADERS); next(); });
  const json = express.json({ limit: "10kb" });

  app.get("/health", (_req, res) => res.json({ ok: true, lenses: db.prepare("SELECT COUNT(*) AS n FROM lenses").get().n }));

  app.get("/vc/v1/explorer/top", (_req, res) =>
    res.json({ lenses: db.prepare(`SELECT * FROM lenses ${ORDER} LIMIT 20`).all().map(toLens) }));

  app.get("/vc/v1/explorer/categories", (_req, res) => {
    const map = new Map();
    for (const r of all()) {
      const id = slug(r.category);
      const c = map.get(id) ?? { id, name: r.category, count: 0 };
      c.count++;
      map.set(id, c);
    }
    res.json({ categories: [...map.values()] });
  });

  app.get("/vc/v1/explorer/category/lenses", (req, res) => {
    const cat = req.query.category;
    if (typeof cat !== "string" || !cat.trim()) return res.status(400).json({ error: "Add a category, for example ?category=spooky." });
    res.json({ lenses: all().filter((r) => slug(r.category) === slug(cat)).map(toLens) });
  });

  app.post("/vc/v1/explorer/search", json, (req, res) => {
    const q = req.body?.query;
    if (typeof q !== "string" || q.length > 100) return res.status(400).json({ error: "Send a search query of up to 100 characters." });
    const rows = db.prepare(
      `SELECT * FROM lenses WHERE instr(lower(name), lower(?1)) > 0 OR instr(lower(category), lower(?1)) > 0 ${ORDER}`,
    ).all(q.trim());
    res.json({ lenses: rows.map(toLens) });
  });

  app.get("/vc/v1/explorer/scheduled", (_req, res) => {
    const today = now().toISOString().slice(0, 10);
    const rows = db.prepare(`SELECT * FROM lenses WHERE sched_from IS NOT NULL AND sched_to IS NOT NULL ${ORDER}`).all()
      .filter((r) => String(r.sched_from).slice(0, 10) <= today && today <= String(r.sched_to).slice(0, 10));
    res.json({ lenses: rows.map(toLens) });
  });

  // ---- upload ----
  const hits = new Map(); // ip -> upload timestamps (ms) in the last hour, in memory only
  const rateLimit = (req, res, next) => {
    const t = now().getTime();
    const ip = clientIp(req);
    const recent = (hits.get(ip) ?? []).filter((x) => t - x < 3_600_000);
    res.set("RateLimit-Limit", String(uploadsPerHour));
    if (recent.length >= uploadsPerHour) {
      res.set("Retry-After", String(Math.ceil((3_600_000 - (t - recent[0])) / 1000)));
      res.set("RateLimit-Remaining", "0");
      return res.status(429).json({ error: "Too many uploads from this address; try again within the hour." });
    }
    recent.push(t);
    hits.set(ip, recent);
    res.set("RateLimit-Remaining", String(uploadsPerHour - recent.length));
    next();
  };
  const tooBig = (res) => res.status(413).json({ error: "The lens pack is larger than 2 MB." });
  const sizeGate = (req, res, next) => {
    // Allow a little multipart framing overhead on top of the 2 MB of file bytes.
    if (Number(req.headers["content-length"] ?? 0) > MAX_UPLOAD_BYTES + 64 * 1024) return tooBig(res);
    next();
  };
  const parts = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_UPLOAD_BYTES, files: 20, fields: 0, parts: 20 } }).any();
  const multipart = (req, res, next) => parts(req, res, (err) => {
    if (!err) return next();
    if (err.code === "LIMIT_FILE_SIZE") return tooBig(res);
    return res.status(400).json({ error: "The upload must be a multipart form with a pack file and image files only." });
  });

  app.post("/vc/v1/import/lens", rateLimit, sizeGate, multipart, (req, res) => {
    const files = req.files ?? [];
    const bad = (msg) => res.status(400).json({ error: msg });
    if (files.reduce((s, f) => s + f.size, 0) > MAX_UPLOAD_BYTES) return tooBig(res);
    const packs = files.filter((f) => f.fieldname === "pack");
    if (packs.length !== 1) return bad("Attach exactly one lens.json in the field named pack.");
    if (!/\.json$/i.test(packs[0].originalname)) return bad("The pack file must be a .json file.");
    const images = files.filter((f) => f.fieldname !== "pack");
    for (const f of images) {
      const name = f.originalname;
      const shown = JSON.stringify(name.slice(0, 60));
      if (!/\.(png|webp)$/i.test(name)) return bad(`Only .json, .png and .webp files are allowed; ${shown} is not.`);
      if (!IMAGE_NAME.test(name)) return bad(`Image names must be lowercase letters, digits and dashes ending in .png or .webp; ${shown} is not.`);
      if (!isImageBytes(f.buffer, name)) return bad(`${name} is not a real PNG or WebP image.`);
    }
    const names = new Set(images.map((f) => f.originalname));
    if (names.size !== images.length) return bad("Two images have the same name.");
    const text = packs[0].buffer.toString("utf8");
    if (hasScriptContent(text)) return bad("The lens pack contains script content, which is not allowed.");
    let parsed;
    try { parsed = JSON.parse(text); } catch { return bad("The lens pack is not valid JSON."); }
    const v = validateLensPack(parsed);
    if (!v.ok) return bad(`The lens pack is not valid: ${v.errors.join(" ")}`);
    const missing = [...new Set(v.pack.layers.filter((l) => l.type === "sprite" && !names.has(l.src)).map((l) => l.src))];
    if (missing.length) return bad(`The pack uses images that were not uploaded: ${missing.join(", ")}.`);

    const id = `${slug(v.pack.name)}-${randomBytes(3).toString("hex")}`;
    const dir = path.join(uploadsDir, id);
    const pack = { ...v.pack, id };
    const firstSprite = pack.layers.find((l) => l.type === "sprite")?.src;
    const thumbFile = names.has("thumb.png") ? "thumb.png" : names.has("thumb.webp") ? "thumb.webp" : firstSprite;
    const str = (x, d) => (typeof x === "string" && x.trim() && x.length <= 60 ? x.trim() : d);
    try {
      fs.mkdirSync(dir);
      fs.writeFileSync(path.join(dir, "lens.json"), JSON.stringify(pack, null, 2));
      for (const f of images) fs.writeFileSync(path.join(dir, f.originalname), f.buffer);
      insert.run(id, pack.name.trim(), pack.category.trim(), thumbFile ? `/media/${id}/${thumbFile}` : null,
        str(pack.author, "Community"), str(pack.license, "unspecified"), now().toISOString(), 0,
        pack.scheduled?.from ?? null, pack.scheduled?.to ?? null);
    } catch (err) {
      fs.rmSync(dir, { recursive: true, force: true });
      log(`upload failed: ${err.message}`);
      return res.status(500).json({ error: "The lens could not be saved; please try again." });
    }
    log(`upload: stored ${id} from ${clientIp(req)}`);
    res.status(201).location(`/media/${id}/lens.json`)
      .json({ lens: toLens(db.prepare("SELECT * FROM lenses WHERE id = ?").get(id)) });
  });

  // ---- reports ----
  app.post("/vc/v1/reporting/lens", json, (req, res) => {
    const { id, reason } = req.body ?? {};
    if (typeof id !== "string" || !SAFE_ID.test(id)) return res.status(400).json({ error: "Send the id of the lens you are reporting." });
    if (typeof reason !== "string" || !reason.trim() || reason.length > 500) return res.status(400).json({ error: "Send a reason of 1 to 500 characters." });
    db.prepare("INSERT INTO reports (lens_id, reason, ip, created_at) VALUES (?,?,?,?)").run(id, reason.trim(), clientIp(req), now().toISOString());
    log(`report: lens ${id}`);
    res.status(202).json({ ok: true });
  });

  // ---- media ----
  app.get("/media/:id/:file", (req, res) => {
    const { id, file } = req.params;
    if (!SAFE_ID.test(id) || !SAFE_FILE.test(file)) return res.status(404).json({ error: "Not found." });
    const root = path.resolve(builtinIds.has(id) ? lensesDir : uploadsDir, id);
    const full = path.resolve(root, file);
    if (!full.startsWith(root + path.sep) || !fs.existsSync(full)) return res.status(404).json({ error: "Not found." });
    res.sendFile(full, { dotfiles: "deny", headers: { "Cache-Control": "public, max-age=300" } });
  });

  // ---- built web client (production, same origin) ----
  const webDist = opts.webDist ? path.resolve(opts.webDist) : null;
  if (webDist && fs.existsSync(path.join(webDist, "index.html"))) {
    app.use(express.static(webDist, { index: "index.html", dotfiles: "ignore", fallthrough: true }));
    // Deep links get the app shell; API, media and file-looking paths keep their JSON 404.
    app.get(/.*/, (req, res, next) => {
      if (/^\/(vc|media|health)(\/|$)/.test(req.path) || path.extname(req.path)) return next();
      res.set("Cache-Control", "no-cache").sendFile(path.join(webDist, "index.html"));
    });
  } else if (webDist) {
    log(`web build not found at ${webDist}; serving the API only`);
  }

  app.use((_req, res) => res.status(404).json({ error: "Not found." }));
  app.use((err, _req, res, _next) => {
    if (err?.type === "entity.parse.failed") return res.status(400).json({ error: "The request body is not valid JSON." });
    if (err?.type === "entity.too.large") return res.status(413).json({ error: "The request body is too large." });
    log(`error: ${err?.message}`);
    res.status(500).json({ error: "Something went wrong on the server." });
  });

  return { app, db, close: () => db.close() };
}

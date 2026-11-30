import { test, before, after, describe } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createApp } from "../src/app.js";

const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(16)]);
const WEBP = Buffer.concat([Buffer.from("RIFF"), Buffer.alloc(4), Buffer.from("WEBP"), Buffer.alloc(8)]);
const goodPack = (over = {}) => ({
  version: 0, name: "Moon Face", category: "Spooky",
  layers: [{ type: "sprite", src: "moon.png", anchor: "head", scale: 1.2 }, { type: "filter", name: "glow" }],
  triggers: [{ on: "blink", do: "pulse", layer: 0 }], ...over,
});

function tmp() { return fs.mkdtempSync(path.join(os.tmpdir(), "ghost-lens-")); }

async function start(lensesDir, extra = {}) {
  const dataDir = tmp();
  const logs = [];
  const { app, close } = createApp({ lensesDir, dataDir, now: () => new Date("2026-10-31T12:00:00Z"), log: (m) => logs.push(m), ...extra });
  const server = await new Promise((r) => { const s = app.listen(0, "127.0.0.1", () => r(s)); });
  const base = `http://127.0.0.1:${server.address().port}`;
  return { base, logs, dataDir, stop: () => new Promise((r) => server.close(() => { close(); r(); })) };
}

function form(pack, files = [["moon.png", PNG]]) {
  const fd = new FormData();
  if (pack !== undefined) fd.append("pack", new Blob([typeof pack === "string" ? pack : JSON.stringify(pack)]), "lens.json");
  for (const [name, buf] of files) fd.append("images", new Blob([buf]), name);
  return fd;
}

let lensesDir, srv;
before(async () => {
  lensesDir = tmp();
  fs.mkdirSync(path.join(lensesDir, "ghost-001"));
  fs.writeFileSync(path.join(lensesDir, "ghost-001", "lens.json"), JSON.stringify({ version: 0, id: "ghost-001" }));
  fs.writeFileSync(path.join(lensesDir, "ghost-001", "thumb.png"), PNG);
  fs.writeFileSync(path.join(lensesDir, "secret.json"), "{\"leak\":true}");
  fs.writeFileSync(path.join(lensesDir, "catalog.json"), JSON.stringify({ lenses: [
    { id: "ghost-001", name: "Ghost", category: "Spooky" },
    { id: "neon-006", name: "Neon Retro", category: "Retro" },
    { id: "pumpkin-002", name: "Pumpkin Head", category: "Spooky", scheduled: { from: "2026-10-25", to: "2026-11-01" } },
  ] }));
  srv = await start(lensesDir, { uploadsPerHour: 100 });
});
after(() => srv.stop());

const post = (url, body) => fetch(srv.base + url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
const upload = (fd, base = srv.base) => fetch(base + "/vc/v1/import/lens", { method: "POST", body: fd });

describe("read routes", () => {
  test("health reports ok and the lens count", async () => {
    const r = await fetch(srv.base + "/health");
    assert.equal(r.status, 200);
    assert.deepEqual(await r.json(), { ok: true, lenses: 3 });
  });

  test("top lists built-ins first in catalog order with the contract Lens shape", async () => {
    const { lenses } = await (await fetch(srv.base + "/vc/v1/explorer/top")).json();
    assert.deepEqual(lenses.slice(0, 3).map((l) => l.id), ["ghost-001", "neon-006", "pumpkin-002"]);
    assert.deepEqual(lenses[0], { id: "ghost-001", name: "Ghost", category: "Spooky", thumbnail: "/media/ghost-001/thumb.png",
      pack: "/media/ghost-001/lens.json", author: "Ghost Lens team", license: "CC0", createdAt: "2026-11-30T00:00:00Z" });
  });

  test("categories carry slug ids and counts", async () => {
    const { categories } = await (await fetch(srv.base + "/vc/v1/explorer/categories")).json();
    assert.deepEqual(categories.find((c) => c.id === "retro"), { id: "retro", name: "Retro", count: 1 });
    assert.ok(categories.find((c) => c.id === "spooky").count >= 2);
  });

  test("category lenses filters by category id; missing category is 400", async () => {
    const { lenses } = await (await fetch(srv.base + "/vc/v1/explorer/category/lenses?category=retro")).json();
    assert.deepEqual(lenses.map((l) => l.id), ["neon-006"]);
    assert.equal((await fetch(srv.base + "/vc/v1/explorer/category/lenses")).status, 400);
  });

  test("search is case-insensitive on name and category", async () => {
    assert.deepEqual((await (await post("/vc/v1/explorer/search", { query: "GHO" })).json()).lenses.map((l) => l.id), ["ghost-001"]);
    assert.deepEqual((await (await post("/vc/v1/explorer/search", { query: "retro" })).json()).lenses.map((l) => l.id), ["neon-006"]);
    assert.deepEqual((await (await post("/vc/v1/explorer/search", { query: "%" })).json()).lenses, []);
    assert.equal((await post("/vc/v1/explorer/search", {})).status, 400);
    assert.equal((await fetch(srv.base + "/vc/v1/explorer/search", { method: "POST", headers: { "content-type": "application/json" }, body: "{bad" })).status, 400);
  });

  test("scheduled returns lenses whose range includes today", async () => {
    const { lenses } = await (await fetch(srv.base + "/vc/v1/explorer/scheduled")).json();
    assert.deepEqual(lenses.map((l) => l.id), ["pumpkin-002"]);
  });

  test("CORS allows the configured web origin only", async () => {
    const ok = await fetch(srv.base + "/health", { headers: { origin: "http://localhost:5173" } });
    assert.equal(ok.headers.get("access-control-allow-origin"), "http://localhost:5173");
    const no = await fetch(srv.base + "/health", { headers: { origin: "https://evil.example" } });
    assert.equal(no.headers.get("access-control-allow-origin"), null);
  });
});

describe("media", () => {
  test("serves built-in files", async () => {
    const r = await fetch(srv.base + "/media/ghost-001/thumb.png");
    assert.equal(r.status, 200);
    assert.deepEqual(Buffer.from(await r.arrayBuffer()), PNG);
  });

  for (const p of ["/media/ghost-001/..%2Fsecret.json", "/media/ghost-001/%2e%2e%2fsecret.json", "/media/..%2F/secret.json",
    "/media/%2e%2e/secret.json", "/media/ghost-001/..%5Csecret.json", "/media/ghost-001/missing.png"]) {
    test(`blocks path escape and missing files: ${p}`, async () => {
      const r = await fetch(srv.base + p);
      assert.equal(r.status, 404);
      assert.doesNotMatch(await r.text(), /leak/);
    });
  }
});

describe("upload", () => {
  test("accepts a valid pack, returns 201 with the Lens and serves its files", async () => {
    const r = await upload(form(goodPack(), [["moon.png", PNG], ["thumb.webp", WEBP]]));
    assert.equal(r.status, 201);
    const { lens } = await r.json();
    assert.match(lens.id, /^moon-face-[0-9a-f]{6}$/);
    assert.equal(lens.thumbnail, `/media/${lens.id}/thumb.webp`);
    assert.equal(lens.pack, `/media/${lens.id}/lens.json`);
    assert.equal(r.headers.get("location"), `/media/${lens.id}/lens.json`);
    const stored = await (await fetch(srv.base + lens.pack)).json();
    assert.equal(stored.id, lens.id);
    assert.equal((await fetch(srv.base + `/media/${lens.id}/moon.png`)).status, 200);
    const top = (await (await fetch(srv.base + "/vc/v1/explorer/top")).json()).lenses.map((l) => l.id);
    assert.equal(top.indexOf(lens.id), 3, "upload comes after the 3 built-ins");
  });

  const rejects = [
    ["no pack field", () => form(undefined), /exactly one lens\.json/],
    ["not JSON", () => form("{nope"), /not valid JSON/],
    ["<script in JSON", () => form(goodPack({ name: "<script>x</script>" })), /script content/],
    ["javascript: in JSON", () => form(goodPack({ category: "javascript:alert(1)" })), /script content/],
    ["schema invalid (bad anchor)", () => form(goodPack({ layers: [{ type: "sprite", src: "moon.png", anchor: "elbow" }] })), /unknown anchor/],
    ["schema invalid (version)", () => form(goodPack({ version: 1 })), /version must be 0/],
    ["more than 8 layers", () => form(goodPack({ layers: Array.from({ length: 9 }, () => ({ type: "filter", name: "glow" })), triggers: [] })), /at most 8 layers/],
    ["sprite src missing from upload", () => form(goodPack(), []), /not uploaded: moon\.png/],
    ["disallowed extension", () => form(goodPack(), [["moon.png", PNG], ["evil.svg", Buffer.from("<svg/>")]]), /Only \.json, \.png and \.webp/],
    ["bad image name", () => form(goodPack(), [["moon.png", PNG], ["Moon_2.png", PNG]]), /lowercase letters/],
    ["fake PNG bytes", () => form(goodPack(), [["moon.png", Buffer.from("GIF89a-not-a-png")]]), /not a real PNG/],
    ["fake WebP bytes", () => form(goodPack(), [["moon.png", PNG], ["x.webp", PNG]]), /not a real PNG or WebP/],
  ];
  for (const [name, make, msg] of rejects) {
    test(`rejects ${name} with 400 and a sentence`, async () => {
      const r = await upload(make());
      assert.equal(r.status, 400);
      assert.match((await r.json()).error, msg);
    });
  }

  test("rejects a pack over 2 MB with 413", async () => {
    const big = Buffer.concat([PNG, Buffer.alloc(2 * 1024 * 1024)]);
    const r = await upload(form(goodPack(), [["moon.png", big]]));
    assert.equal(r.status, 413);
  });

  test("rejects files that add up to more than 2 MB with 413", async () => {
    const half = Buffer.concat([PNG, Buffer.alloc(1024 * 1024 + 10)]);
    const fd = form(goodPack(), [["moon.png", half], ["b.png", half]]);
    const r = await fetch(srv.base + "/vc/v1/import/lens", { method: "POST", body: fd });
    assert.equal(r.status, 413);
  });

  test("rate-limits uploads per IP with 429", async () => {
    const s = await start(lensesDir, { uploadsPerHour: 2 });
    try {
      assert.equal((await upload(form(goodPack()), s.base)).status, 201);
      assert.equal((await upload(form(goodPack()), s.base)).status, 201);
      const r = await upload(form(goodPack()), s.base);
      assert.equal(r.status, 429);
      assert.ok(Number(r.headers.get("retry-after")) > 0);
    } finally { await s.stop(); }
  });
});

describe("reports", () => {
  test("stores a report and answers 202", async () => {
    const r = await post("/vc/v1/reporting/lens", { id: "ghost-001", reason: "Looks broken" });
    assert.equal(r.status, 202);
    assert.deepEqual(await r.json(), { ok: true });
  });
  test("rejects a report without id or reason", async () => {
    assert.equal((await post("/vc/v1/reporting/lens", { reason: "x" })).status, 400);
    assert.equal((await post("/vc/v1/reporting/lens", { id: "ghost-001" })).status, 400);
  });
});

describe("startup", () => {
  test("missing catalog.json starts with 0 lenses and logs it", async () => {
    const s = await start(path.join(tmp(), "nope"));
    try {
      assert.deepEqual(await (await fetch(s.base + "/health")).json(), { ok: true, lenses: 0 });
      assert.ok(s.logs.some((m) => /0 built-in lenses/.test(m)));
    } finally { await s.stop(); }
  });
});

describe("production serving", () => {
  let p, webDist;
  before(async () => {
    webDist = tmp();
    fs.writeFileSync(path.join(webDist, "index.html"), "<!doctype html><title>Ghost Lens</title>");
    fs.mkdirSync(path.join(webDist, "assets"));
    fs.writeFileSync(path.join(webDist, "assets", "app.js"), "console.log(1)");
    p = await start(lensesDir, { webDist, production: true });
  });
  after(() => p.stop());

  test("serves the built web client at /", async () => {
    const r = await fetch(p.base + "/");
    assert.equal(r.status, 200);
    assert.match(await r.text(), /<title>Ghost Lens<\/title>/);
  });

  test("serves static assets", async () => {
    const r = await fetch(p.base + "/assets/app.js");
    assert.equal(r.status, 200);
    assert.equal(await r.text(), "console.log(1)");
  });

  test("falls back to index.html for a deep link", async () => {
    const r = await fetch(p.base + "/lens/ghost-001", { headers: { accept: "text/html" } });
    assert.equal(r.status, 200);
    assert.match(await r.text(), /Ghost Lens/);
  });

  test("API and media misses stay JSON 404, not the SPA", async () => {
    for (const u of ["/vc/v1/nope", "/media/nope-1/x.png", "/assets/missing.js"]) {
      const r = await fetch(p.base + u);
      assert.equal(r.status, 404, u);
      assert.deepEqual(await r.json(), { error: "Not found." }, u);
    }
  });

  test("API routes still answer before the SPA", async () => {
    const r = await fetch(p.base + "/vc/v1/explorer/top");
    assert.equal(r.status, 200);
    assert.ok(Array.isArray((await r.json()).lenses));
  });

  test("sends the security headers", async () => {
    for (const u of ["/", "/health"]) {
      const r = await fetch(p.base + u);
      const csp = r.headers.get("content-security-policy") ?? "";
      assert.match(csp, /default-src 'self'/, u);
      assert.match(csp, /script-src 'self' 'wasm-unsafe-eval' https:\/\/cdn\.jsdelivr\.net/, u);
      assert.match(csp, /connect-src [^;]*https:\/\/cdn\.jsdelivr\.net[^;]*https:\/\/storage\.googleapis\.com/, u);
      assert.match(csp, /object-src 'none'/, u);
      assert.match(csp, /frame-ancestors 'none'/, u);
      assert.equal(r.headers.get("permissions-policy"), "camera=(self), microphone=(), geolocation=()", u);
      assert.equal(r.headers.get("x-content-type-options"), "nosniff", u);
      assert.equal(r.headers.get("referrer-policy"), "strict-origin-when-cross-origin", u);
    }
  });

  test("dev mode sends no CSP and does not serve a web build", async () => {
    const r = await fetch(srv.base + "/");
    assert.equal(r.status, 404);
    assert.equal(r.headers.get("content-security-policy"), null);
  });
});

describe("client IP behind Cloudflare", () => {
  const fromIp = (base, ip) => fetch(base + "/vc/v1/import/lens", { method: "POST", body: form(goodPack()), headers: { "cf-connecting-ip": ip } });

  test("TRUST_CF on: limits per CF-Connecting-IP, so two visitors get separate budgets", async () => {
    const s = await start(lensesDir, { uploadsPerHour: 1, trustCf: true });
    try {
      assert.equal((await fromIp(s.base, "203.0.113.1")).status, 201);
      assert.equal((await fromIp(s.base, "203.0.113.1")).status, 429);
      assert.equal((await fromIp(s.base, "203.0.113.2")).status, 201);
    } finally { await s.stop(); }
  });

  test("TRUST_CF off: a spoofed CF-Connecting-IP is ignored and the socket IP is limited", async () => {
    const s = await start(lensesDir, { uploadsPerHour: 1 });
    try {
      assert.equal((await fromIp(s.base, "203.0.113.1")).status, 201);
      assert.equal((await fromIp(s.base, "203.0.113.2")).status, 429);
    } finally { await s.stop(); }
  });
});

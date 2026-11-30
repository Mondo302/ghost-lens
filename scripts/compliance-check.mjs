#!/usr/bin/env node
// Ghost Lens compliance check. No dependencies. Exit 0 = pass, exit 1 = at least one finding.
// Usage: node scripts/compliance-check.mjs [repoRoot]
// Checks (see .kiro/steering/compliance.md):
//   (a) banned third-party trademark words outside the allowlisted files
//   (b) .kiro listed in any .gitignore
//   (c) likely secrets
//   (d) LICENSE missing or not MIT
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, relative, sep, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(process.argv[2] ?? join(dirname(fileURLToPath(import.meta.url)), ".."));

// The banned words are assembled from parts so this file never contains them itself.
const W = "sn" + "ap";
// CSS's own scroll-snap properties (scroll-snap-type, scroll-snap-align, scroll-snap-stop) are not the brand.
const TRADEMARK = new RegExp(`(?<!scroll-)\\b${W}\\b|${W}chat`, "i");
// U+00E2 U+20AC starts every curly quote or dash that was saved as UTF-8 and re-read as Windows-1252.
// Built from escapes so this file never contains it.
const MOJIBAKE = new RegExp(String.fromCharCode(0xe2, 0x20ac));

// Files allowed to name the resurrected app (README "what this resurrects" + "Not affiliated",
// NOTICE upstream credit) and the team's source pack. Paths are repo-relative, forward slashes.
const TRADEMARK_ALLOW = new Set(["README.md", "NOTICE.md", "docs/project-pack.md"]);
const SKIP_DIRS = new Set(["node_modules", "dist", ".git", "coverage", "test-results", "playwright-report"]);
const SKIP_FILES = new Set(["package-lock.json"]);
const BINARY_EXT = /\.(png|webp|jpe?g|gif|ico|woff2?|ttf|otf|mp4|webm|mov|mp3|wav|zip|gz|pdf|task|tflite|wasm|sqlite|db)$/i;
const MAX_BYTES = 2 * 1024 * 1024;

const SECRETS = [
  ["private key header", /-----BEGIN (?:RSA |EC |DSA |OPENSSH |ENCRYPTED )?PRIVATE KEY-----/],
  ["API key starting sk-", /\bsk-[A-Za-z0-9_-]{16,}/],
  ["AWS access key id", /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/],
  ["password with a value", /password\s*=\s*["']?(?!process\.env|import\.meta\.env)[^\s"'$<>{}]{3,}/i],
];

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    let st;
    try { st = statSync(full); } catch { continue; }
    if (st.isDirectory()) { if (!SKIP_DIRS.has(name)) walk(full, out); }
    else if (st.isFile()) out.push({ full, rel: relative(root, full).split(sep).join("/"), size: st.size });
  }
  return out;
}

const findings = [];
const files = walk(root);

for (const f of files) {
  const base = f.rel.split("/").pop();
  if (base === ".gitignore") {
    const lines = readFileSync(f.full, "utf8").split(/\r?\n/);
    lines.forEach((raw, i) => {
      const line = raw.trim().replace(/^\//, "").replace(/\/$/, "");
      if (line && !line.startsWith("#") && !line.startsWith("!") && (line === ".kiro" || line.startsWith(".kiro/") || line === ".kiro*")) {
        findings.push(`(b) .kiro is ignored: ${f.rel}:${i + 1}: ${raw.trim()}`);
      }
    });
  }
  if (SKIP_FILES.has(base) || BINARY_EXT.test(base) || f.size > MAX_BYTES) continue;
  let text;
  try { text = readFileSync(f.full, "utf8"); } catch { continue; }
  const lines = text.split(/\r?\n/);
  lines.forEach((line, i) => {
    if (!TRADEMARK_ALLOW.has(f.rel) && TRADEMARK.test(line)) {
      findings.push(`(a) trademark word: ${f.rel}:${i + 1}`);
    }
    for (const [label, re] of SECRETS) {
      if (re.test(line)) findings.push(`(c) possible secret (${label}): ${f.rel}:${i + 1}`);
    }
    // (e) Text saved in the wrong encoding: UTF-8 read as Windows-1252 turns curly quotes and dashes into garbage.
    // It shipped once (2026-12-01, the search announcement) and only a browser test caught it.
    if (MOJIBAKE.test(line)) findings.push(`(e) garbled text (wrong encoding): ${f.rel}:${i + 1}`);
  });
}

const licensePath = join(root, "LICENSE");
if (!existsSync(licensePath)) {
  findings.push("(d) LICENSE file is missing");
} else {
  const lic = readFileSync(licensePath, "utf8");
  if (!/MIT License/.test(lic) || !/Permission is hereby granted, free of charge/.test(lic)) {
    findings.push("(d) LICENSE is not the MIT license text");
  }
}

if (findings.length) {
  console.error(`Compliance check FAILED: ${findings.length} finding(s) in ${files.length} files`);
  for (const f of findings) console.error("  " + f);
  process.exit(1);
}
console.log(`Compliance check passed: ${files.length} files scanned, 0 findings.`);

#!/usr/bin/env node
// Copies the built-in lenses into web/public/lenses/ so the static site (GitHub Pages) can serve them.
// Copies lenses/catalog.json and, per lens, lens.json plus its top-level .png/.webp files (art/ sources are skipped).
// The output folder is generated: it is gitignored and rebuilt on every dev/build.
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const src = resolve(here, "..", "..", "lenses");
const out = resolve(here, "..", "public", "lenses");

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
copyFileSync(join(src, "catalog.json"), join(out, "catalog.json"));
const catalog = JSON.parse(readFileSync(join(src, "catalog.json"), "utf8"));
let files = 0;
for (const { id } of catalog) {
  const dir = join(src, id);
  if (!/^[a-z0-9-]+$/.test(id) || !existsSync(dir)) throw new Error(`catalog.json names lens "${id}" but lenses/${id}/ is missing`);
  mkdirSync(join(out, id));
  for (const name of readdirSync(dir)) {
    if (!statSync(join(dir, name)).isFile() || !/^(lens\.json|[a-z0-9-]+\.(png|webp))$/.test(name)) continue;
    copyFileSync(join(dir, name), join(out, id, name));
    files++;
  }
}
console.log(`copy-lenses: ${catalog.length} lenses, ${files} files -> web/public/lenses/`);

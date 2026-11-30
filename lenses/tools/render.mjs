// Renders every lenses/<id>/art/*.svg to lenses/<id>/<name>.png (transparent, 512 px on the long side)
// and builds lenses/<id>/thumb.png (256x256 on the surface colour #1E1A33, motif centred).
// Usage: cd lenses/tools && npm install --before=2026-11-15 && node render.mjs
import { Resvg } from "@resvg/resvg-js";
import { readdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const LONG_SIDE = 512;
const THUMB = 256;
const SURFACE = "#1E1A33";

// Which art files make up each thumbnail (drawn in order, all in the same box).
const THUMB_LAYERS = {
  "ghost-001": ["ghost-sheet"],
  "pumpkin-002": ["pumpkin", "mouth-glow"],
  "vampire-003": ["fangs"],
  "skeleton-004": ["bone-mask"],
  "witch-005": ["witch-hat"],
  "neon-006": ["neon-frame"],
  "web-007": ["web", "spider"],
  "zombie-008": ["stitches"],
  "mummy-009": ["wraps", "loose-strip"],
  "cat-010": ["ears", "whiskers"],
  "devil-011": ["horns"],
  "frost-012": ["frost-left", "frost-right"],
};

// Optional per-layer box [x, y, w, h] in the 256 px thumb, for layers that sit apart on the face or frame
// (default: every layer in the same centred padded box).
const THUMB_BOX = {
  "devil-011": { horns: [8, 58, 240, 120] },
  "cat-010": { ears: [28, 34, 200, 100], whiskers: [38, 144, 180, 72] },
  "frost-012": { "frost-left": [0, 0, 128, 128], "frost-right": [128, 0, 128, 128] },
};

const viewBox = (svg) => svg.match(/viewBox="([\d.\s-]+)"/)[1].trim().split(/\s+/).map(Number);

function renderPng(svg, fit) {
  return new Resvg(svg, { fitTo: fit, background: "rgba(0,0,0,0)" }).render().asPng();
}

for (const id of readdirSync(ROOT)) {
  const artDir = `${ROOT}${id}/art`;
  if (!existsSync(artDir)) continue;
  const sources = {};
  for (const file of readdirSync(artDir).filter((f) => f.endsWith(".svg"))) {
    const name = file.replace(/\.svg$/, "");
    const svg = readFileSync(`${artDir}/${file}`, "utf8");
    sources[name] = svg;
    const [, , w, h] = viewBox(svg);
    const fit = w >= h ? { mode: "width", value: LONG_SIDE } : { mode: "height", value: LONG_SIDE };
    writeFileSync(`${ROOT}${id}/${name}.png`, renderPng(svg, fit));
    console.log(`${id}/${name}.png`);
  }

  // Thumbnail: nest each layer's SVG in a padded square box on the surface colour.
  const layers = THUMB_LAYERS[id] ?? Object.keys(sources);
  const pad = 28;
  const box = THUMB - pad * 2;
  const nested = layers
    .map((name) => {
      const svg = sources[name];
      if (!svg) throw new Error(`${id}: thumb layer ${name}.svg missing`);
      const [x, y, w, h] = THUMB_BOX[id]?.[name] ?? [pad, pad, box, box];
      return svg.replace(/<svg\b([^>]*?)\swidth="[\d.]+"\s+height="[\d.]+"/, `<svg$1 x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid meet"`);
    })
    .join("\n");
  const thumbSvg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${THUMB} ${THUMB}" width="${THUMB}" height="${THUMB}">
<rect width="${THUMB}" height="${THUMB}" fill="${SURFACE}"/>
${nested}
</svg>`;
  writeFileSync(`${ROOT}${id}/thumb.png`, renderPng(thumbSvg, { mode: "original" }));
  console.log(`${id}/thumb.png`);
}

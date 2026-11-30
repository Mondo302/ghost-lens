// Writes lenses/<id>/lens.json (lens pack format v0, docs/CONTRACT.md) and lenses/catalog.json.
// Placement numbers are derived from the art geometry (see lenses/README.md); fit on a real face is untested.
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const CREATED = "2026-11-30T00:00:00Z";

const packs = [
  {
    id: "ghost-001", name: "Ghost", category: "Spooky",
    layers: [
      { type: "sprite", src: "ghost-sheet.png", anchor: "head", scale: 1.5, offset: [0, -0.05] },
      { type: "tint", color: "#BFD8FF", opacity: 0.15 },
    ],
  },
  {
    id: "pumpkin-002", name: "Pumpkin Head", category: "Spooky",
    layers: [
      { type: "sprite", src: "pumpkin.png", anchor: "head", scale: 1.55, offset: [0, -0.08] },
      { type: "sprite", src: "mouth-glow.png", anchor: "head", scale: 1.55, offset: [0, -0.08] },
    ],
    triggers: [{ on: "mouthOpen", do: "show", layer: 1 }],
  },
  {
    id: "vampire-003", name: "Vampire", category: "Spooky",
    layers: [
      { type: "filter", name: "pale" },
      { type: "sprite", src: "fangs.png", anchor: "mouth", scale: 0.55, offset: [0, 0.02] },
      { type: "sprite", src: "bats.png", anchor: "head", scale: 2.2, offset: [0, -0.85] },
    ],
    triggers: [{ on: "mouthOpen", do: "show", layer: 2 }],
  },
  {
    id: "skeleton-004", name: "Skeleton", category: "Spooky",
    layers: [
      { type: "filter", name: "grayscale" },
      { type: "sprite", src: "bone-mask.png", anchor: "head", scale: 1.35, offset: [0, -0.03] },
    ],
  },
  {
    id: "witch-005", name: "Witch Hat", category: "Costume",
    layers: [{ type: "sprite", src: "witch-hat.png", anchor: "forehead", scale: 1.6, offset: [0, -0.45] }],
  },
  {
    id: "neon-006", name: "Neon Retro", category: "Retro",
    layers: [
      { type: "filter", name: "scanlines" },
      { type: "filter", name: "glow" },
      { type: "sprite", src: "neon-frame.png", anchor: "frame-top-left", scale: 0.22, offset: [0, 0], rotate: false },
    ],
  },
  {
    id: "web-007", name: "Spiderweb Corner", category: "Spooky",
    layers: [
      { type: "sprite", src: "web.png", anchor: "frame-top-right", scale: 0.35, offset: [0, 0], rotate: false },
      { type: "sprite", src: "spider.png", anchor: "frame-top-right", scale: 0.35, offset: [0, 0], rotate: false },
    ],
    triggers: [{ on: "blink", do: "pulse", layer: 1 }],
  },
  {
    id: "zombie-008", name: "Zombie Tint", category: "Color",
    layers: [
      { type: "filter", name: "green-grade" },
      { type: "filter", name: "glitch" },
      { type: "sprite", src: "stitches.png", anchor: "forehead", scale: 0.5, offset: [0.06, -0.04] },
    ],
  },
  {
    // wraps.svg and loose-strip.svg share ghost-sheet's 400x480 box, so they use its placement.
    id: "mummy-009", name: "Mummy Wraps", category: "Spooky",
    layers: [
      { type: "sprite", src: "wraps.png", anchor: "head", scale: 1.5, offset: [0, -0.05] },
      { type: "sprite", src: "loose-strip.png", anchor: "head", scale: 1.5, offset: [0, -0.05] },
    ],
    triggers: [{ on: "mouthOpen", do: "pulse", layer: 1 }],
  },
  {
    id: "cat-010", name: "Black Cat", category: "Costume",
    layers: [
      { type: "sprite", src: "ears.png", anchor: "forehead", scale: 1.2, offset: [0, -0.4] },
      { type: "sprite", src: "whiskers.png", anchor: "nose", scale: 0.9, offset: [0, 0.04] },
    ],
    triggers: [{ on: "blink", do: "pulse", layer: 0 }],
  },
  {
    id: "devil-011", name: "Little Devil", category: "Costume",
    layers: [
      { type: "tint", color: "#E0303C", opacity: 0.12 },
      { type: "sprite", src: "horns.png", anchor: "forehead", scale: 1.1, offset: [0, -0.32] },
    ],
  },
  {
    id: "frost-012", name: "First Frost", category: "Seasonal",
    layers: [
      { type: "filter", name: "pale" },
      { type: "tint", color: "#BFDDFF", opacity: 0.16 },
      { type: "sprite", src: "frost-left.png", anchor: "frame-top-left", scale: 0.3, offset: [0, 0], rotate: false },
      { type: "sprite", src: "frost-right.png", anchor: "frame-top-right", scale: 0.3, offset: [0, 0], rotate: false },
    ],
    // Read by the server's catalog seeding (l.scheduled.from / .to) for GET /vc/v1/explorer/scheduled.
    scheduled: { from: "2026-12-01", to: "2027-01-31" },
  },
];

const catalog = [];
for (const p of packs) {
  const pack = { version: 0, id: p.id, name: p.name, category: p.category, layers: p.layers };
  if (p.triggers) pack.triggers = p.triggers;
  writeFileSync(`${ROOT}${p.id}/lens.json`, JSON.stringify(pack, null, 2) + "\n");
  catalog.push({
    id: p.id, name: p.name, category: p.category,
    thumbnail: `/media/${p.id}/thumb.png`, pack: `/media/${p.id}/lens.json`,
    author: "Ghost Lens team", license: "CC0", createdAt: CREATED,
    ...(p.scheduled ? { scheduled: p.scheduled } : {}),
  });
}
writeFileSync(`${ROOT}catalog.json`, JSON.stringify(catalog, null, 2) + "\n");
console.log(`wrote ${packs.length} lens.json + catalog.json`);

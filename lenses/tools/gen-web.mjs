// Generates lenses/web-007/art/web.svg: a corner spiderweb anchored at the top-right corner.
// Run once with `node gen-web.mjs`; the SVG it writes is the committed source art.
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const SPOKES = 6;
const RINGS = [60, 112, 170, 232, 298, 366];
const pts = (r) =>
  Array.from({ length: SPOKES }, (_, i) => {
    const t = (i / (SPOKES - 1)) * (Math.PI / 2);
    return [400 - r * Math.cos(t), r * Math.sin(t)];
  });
const f = (n) => n.toFixed(1);

let threads = "";
for (const [x, y] of pts(430)) threads += `<path d="M400,0 L${f(x)},${f(y)}"/>`;
let spiral = "";
for (const r of RINGS) {
  const p = pts(r);
  let d = `M${f(p[0][0])},${f(p[0][1])}`;
  for (let i = 1; i < SPOKES; i++) {
    const t = ((i - 0.5) / (SPOKES - 1)) * (Math.PI / 2);
    const c = r * 0.86; // sag toward the corner
    d += ` Q${f(400 - c * Math.cos(t))},${f(c * Math.sin(t))} ${f(p[i][0])},${f(p[i][1])}`;
  }
  spiral += `<path d="${d}"/>`;
}
const g = (stroke, w, o) =>
  `<g fill="none" stroke="${stroke}" stroke-width="${w}" stroke-opacity="${o}" stroke-linecap="round">${threads}${spiral}</g>`;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="400" height="400">\n${g("#1E1A33", 8, 0.35)}\n${g("#EDE8FF", 3.5, 0.92)}\n</svg>\n`;
writeFileSync(fileURLToPath(new URL("../web-007/art/web.svg", import.meta.url)), svg);
console.log("wrote web-007/art/web.svg");

// One-time writer for the original SVG source art (kept so the art is reproducible in one step).
// The SVG files it writes under lenses/<id>/art/ are the real sources; edit those, not this, after the first run.
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const put = (rel, body) => {
  const p = root + rel;
  mkdirSync(p.slice(0, p.lastIndexOf("/")), { recursive: true });
  writeFileSync(p, body.trim() + "\n");
};

put("ghost-001/art/ghost-sheet.svg", `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 480" width="400" height="480">
  <defs>
    <mask id="gh-holes">
      <rect width="400" height="480" fill="#fff"/>
      <ellipse cx="148" cy="224" rx="27" ry="35" fill="#000"/>
      <ellipse cx="252" cy="224" rx="27" ry="35" fill="#000"/>
      <ellipse cx="200" cy="304" rx="20" ry="27" fill="#000"/>
    </mask>
  </defs>
  <g mask="url(#gh-holes)">
    <path d="M200,18 C110,18 62,95 62,200 C62,300 40,380 24,440 C50,470 70,430 95,452 C120,474 140,430 165,455 C190,480 210,430 235,455 C260,480 280,430 305,452 C330,474 350,430 376,440 C360,380 338,300 338,200 C338,95 290,18 200,18 Z" fill="#EEF4FF" fill-opacity="0.86" stroke="#9DB6E8" stroke-width="6" stroke-linejoin="round"/>
    <path d="M300,120 C322,170 322,260 316,330 C330,380 345,410 360,432 C342,425 330,436 318,446 C300,400 292,330 296,250 Z" fill="#C7D7F5" fill-opacity="0.7"/>
    <path d="M120,70 C140,50 170,40 196,40" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round" opacity="0.9"/>
  </g>
  <g fill="none" stroke="#2B2350" stroke-width="6">
    <ellipse cx="148" cy="224" rx="27" ry="35"/>
    <ellipse cx="252" cy="224" rx="27" ry="35"/>
    <ellipse cx="200" cy="304" rx="20" ry="27"/>
  </g>
</svg>`);

const MOUTH = "M110,290 C160,336 320,336 370,290 C356,372 304,404 240,404 C176,404 124,372 110,290 Z";
const TEETH = `<g fill="#FF8A1F" stroke="#7A2E05" stroke-width="4">
    <rect x="200" y="318" width="32" height="28" rx="3"/>
    <rect x="252" y="374" width="30" height="30" rx="3"/>
    <rect x="160" y="370" width="28" height="26" rx="3"/>
  </g>`;

put("pumpkin-002/art/pumpkin.svg", `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 440" width="480" height="440">
  <path d="M232,78 C228,50 236,24 258,8 L276,20 C260,36 254,56 256,80 Z" fill="#3F6B2A" stroke="#1F3A14" stroke-width="5" stroke-linejoin="round"/>
  <path d="M262,40 C290,22 320,30 330,52 C308,46 288,52 272,64" fill="#5E9A3A" stroke="#1F3A14" stroke-width="4"/>
  <g stroke="#7A2E05" stroke-width="6">
    <ellipse cx="128" cy="258" rx="108" ry="160" fill="#E8620E"/>
    <ellipse cx="352" cy="258" rx="108" ry="160" fill="#E8620E"/>
    <ellipse cx="188" cy="252" rx="92" ry="172" fill="#FF7A1A"/>
    <ellipse cx="292" cy="252" rx="92" ry="172" fill="#FF7A1A"/>
    <ellipse cx="240" cy="250" rx="78" ry="176" fill="#FF8A1F"/>
  </g>
  <path d="M206,110 C196,160 196,220 204,260" fill="none" stroke="#FFC07A" stroke-width="9" stroke-linecap="round" opacity="0.7"/>
  <g fill="#2A0E05" stroke="#7A2E05" stroke-width="4" stroke-linejoin="round">
    <path d="M128,222 L204,222 L166,158 Z"/>
    <path d="M276,222 L352,222 L314,158 Z"/>
    <path d="M222,268 L258,268 L240,240 Z"/>
    <path d="${MOUTH}"/>
  </g>
  ${TEETH}
</svg>`);

put("pumpkin-002/art/mouth-glow.svg", `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 440" width="480" height="440">
  <defs><filter id="pk-blur" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="14"/></filter></defs>
  <path d="${MOUTH}" fill="#FFB000" filter="url(#pk-blur)" opacity="0.9"/>
  <path d="${MOUTH}" fill="#FFE27A" stroke="#7A2E05" stroke-width="4"/>
  <path d="M150,330 C200,356 280,356 330,330 C320,370 290,388 240,388 C190,388 160,370 150,330 Z" fill="#FFF6C8"/>
  ${TEETH}
</svg>`);

put("vampire-003/art/fangs.svg", `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 130" width="300" height="130">
  <g fill="#FFFDF5" stroke="#3B2A3F" stroke-width="5" stroke-linejoin="round">
    <path d="M70,8 Q95,0 120,8 Q109,62 96,116 Q82,62 70,8 Z"/>
    <path d="M180,8 Q205,0 230,8 Q218,62 204,116 Q192,62 180,8 Z"/>
  </g>
  <path d="M80,16 Q86,40 92,70" fill="none" stroke="#D9D2E8" stroke-width="5" stroke-linecap="round"/>
  <path d="M190,16 Q196,40 202,70" fill="none" stroke="#D9D2E8" stroke-width="5" stroke-linecap="round"/>
  <path d="M204,112 C198,120 198,128 204,128 C210,128 210,120 204,112 Z" fill="#C21E3A"/>
</svg>`);

put("vampire-003/art/bats.svg", `
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 600 260" width="600" height="260">
  <defs>
    <g id="bat">
      <path d="M0,-6 C-8,-18 -26,-26 -58,-22 C-48,-14 -46,-4 -50,8 C-42,0 -34,2 -30,12 C-24,4 -16,4 -12,12 C-8,4 -4,2 0,6 C4,2 8,4 12,12 C16,4 24,4 30,12 C34,2 42,0 50,8 C46,-4 48,-14 58,-22 C26,-26 8,-18 0,-6 Z" fill="#241B3D" stroke="#F4F1FF" stroke-opacity="0.55" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M-7,-4 L-9,-18 L-3,-10 L3,-10 L9,-18 L7,-4 C6,8 -6,8 -7,-4 Z" fill="#241B3D" stroke="#F4F1FF" stroke-opacity="0.55" stroke-width="2"/>
      <circle cx="-3" cy="-5" r="1.8" fill="#FF8A1F"/><circle cx="3" cy="-5" r="1.8" fill="#FF8A1F"/>
    </g>
  </defs>
  <use xlink:href="#bat" transform="translate(300,120) scale(2.4)"/>
  <use xlink:href="#bat" transform="translate(120,90) scale(1.7) rotate(-14)"/>
  <use xlink:href="#bat" transform="translate(480,80) scale(1.8) rotate(12)"/>
  <use xlink:href="#bat" transform="translate(70,200) scale(1.1) rotate(8)"/>
  <use xlink:href="#bat" transform="translate(530,195) scale(1.2) rotate(-10)"/>
  <use xlink:href="#bat" transform="translate(210,215) scale(0.9) rotate(18)"/>
  <use xlink:href="#bat" transform="translate(400,220) scale(0.85) rotate(-20)"/>
</svg>`);

put("skeleton-004/art/bone-mask.svg", `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500" width="400" height="500">
  <defs>
    <mask id="sk-holes">
      <rect width="400" height="500" fill="#fff"/>
      <ellipse cx="140" cy="226" rx="27" ry="23" fill="#000"/>
      <ellipse cx="260" cy="226" rx="27" ry="23" fill="#000"/>
    </mask>
  </defs>
  <g mask="url(#sk-holes)">
    <path d="M200,20 C95,20 40,100 40,200 C40,270 70,320 100,345 L106,420 C106,450 130,472 160,472 L240,472 C270,472 294,450 294,420 L300,345 C330,320 360,270 360,200 C360,100 305,20 200,20 Z" fill="#F3EFE4" stroke="#2A2238" stroke-width="8" stroke-linejoin="round"/>
    <path d="M90,110 C110,70 150,48 190,44" fill="none" stroke="#fff" stroke-width="12" stroke-linecap="round"/>
    <path d="M300,250 C320,290 312,320 290,338" fill="none" stroke="#CFC8B6" stroke-width="10" stroke-linecap="round"/>
    <path d="M100,250 C80,290 88,320 110,338" fill="none" stroke="#CFC8B6" stroke-width="10" stroke-linecap="round"/>
    <path d="M140,182 C100,182 86,212 90,234 C96,264 124,272 146,268 C176,262 192,240 188,214 C184,194 166,182 140,182 Z" fill="#2A2238"/>
    <path d="M260,182 C300,182 314,212 310,234 C304,264 276,272 254,268 C224,262 208,240 212,214 C216,194 234,182 260,182 Z" fill="#2A2238"/>
    <path d="M200,280 C188,300 178,320 186,330 C192,336 198,328 200,322 C202,328 208,336 214,330 C222,320 212,300 200,280 Z" fill="#2A2238"/>
    <rect x="128" y="372" width="144" height="62" rx="16" fill="#2A2238"/>
  </g>
  <g fill="#F3EFE4" stroke="#2A2238" stroke-width="3">
    <rect x="136" y="374" width="22" height="26" rx="4"/><rect x="162" y="374" width="22" height="28" rx="4"/><rect x="188" y="374" width="24" height="28" rx="4"/><rect x="216" y="374" width="22" height="28" rx="4"/><rect x="242" y="374" width="22" height="26" rx="4"/>
    <rect x="140" y="406" width="22" height="24" rx="4"/><rect x="166" y="406" width="22" height="26" rx="4"/><rect x="192" y="406" width="22" height="26" rx="4"/><rect x="218" y="406" width="22" height="26" rx="4"/><rect x="244" y="406" width="20" height="24" rx="4"/>
  </g>
</svg>`);

put("witch-005/art/witch-hat.svg", `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 420" width="480" height="420">
  <ellipse cx="240" cy="350" rx="226" ry="50" fill="#2B2140" stroke="#120E1F" stroke-width="6"/>
  <path d="M146,352 C168,262 196,166 228,92 C246,50 292,22 338,44 C304,50 284,74 280,114 C292,196 318,276 334,352 Z" fill="#3A2C5C" stroke="#120E1F" stroke-width="6" stroke-linejoin="round"/>
  <path d="M190,250 C204,190 220,140 238,100" fill="none" stroke="#6E58A8" stroke-width="9" stroke-linecap="round"/>
  <path d="M156,306 L324,306 L334,352 L146,352 Z" fill="#FF8A1F" stroke="#120E1F" stroke-width="5" stroke-linejoin="round"/>
  <rect x="216" y="309" width="48" height="38" rx="4" fill="none" stroke="#FFE2B8" stroke-width="7"/>
  <path d="M14,352 A226,50 0 0 0 466,352 A226,30 0 0 1 14,352 Z" fill="#2B2140" stroke="#120E1F" stroke-width="6" stroke-linejoin="round"/>
  <path d="M60,372 C120,392 200,398 260,396" fill="none" stroke="#4E3F78" stroke-width="6" stroke-linecap="round"/>
</svg>`);

const NEON_GHOST = "M200,80 C162,80 142,108 142,142 L142,214 L160,200 L178,214 L200,200 L222,214 L240,200 L258,214 L258,142 C258,108 238,80 200,80 Z";
put("neon-006/art/neon-frame.svg", `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="400" height="300">
  <defs><filter id="ne-glow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="9"/></filter></defs>
  <g filter="url(#ne-glow)" opacity="0.9" fill="none" stroke-linecap="round" stroke-linejoin="round">
    <rect x="30" y="30" width="340" height="240" rx="36" stroke="#FF3FA4" stroke-width="18"/>
    <path d="${NEON_GHOST}" stroke="#3FF0FF" stroke-width="16"/>
  </g>
  <g fill="none" stroke-linecap="round" stroke-linejoin="round">
    <rect x="30" y="30" width="340" height="240" rx="36" stroke="#FFB8DD" stroke-width="7"/>
    <path d="${NEON_GHOST}" stroke="#D8FDFF" stroke-width="6"/>
  </g>
  <circle cx="180" cy="140" r="8" fill="#D8FDFF"/><circle cx="220" cy="140" r="8" fill="#D8FDFF"/>
</svg>`);

put("web-007/art/spider.svg", `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="400" height="400">
  <path d="M268,0 L268,236" stroke="#EDE8FF" stroke-width="3" stroke-opacity="0.9"/>
  <g fill="none" stroke="#1B1428" stroke-width="7" stroke-linecap="round" stroke-linejoin="round">
    <path d="M256,262 L222,240 L208,212"/><path d="M254,270 L214,268 L196,250"/><path d="M256,280 L222,296 L210,322"/><path d="M260,288 L238,318 L236,344"/>
    <path d="M280,262 L314,240 L328,212"/><path d="M282,270 L322,268 L340,250"/><path d="M280,280 L314,296 L326,322"/><path d="M276,288 L298,318 L300,344"/>
  </g>
  <circle cx="268" cy="282" r="26" fill="#1B1428" stroke="#EDE8FF" stroke-opacity="0.6" stroke-width="3"/>
  <circle cx="268" cy="248" r="15" fill="#1B1428" stroke="#EDE8FF" stroke-opacity="0.6" stroke-width="3"/>
  <circle cx="262" cy="246" r="3.5" fill="#FF8A1F"/><circle cx="274" cy="246" r="3.5" fill="#FF8A1F"/>
  <path d="M260,276 L268,290 L276,276" fill="none" stroke="#FF8A1F" stroke-width="4" stroke-linecap="round"/>
</svg>`);

put("zombie-008/art/stitches.svg", `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 100" width="300" height="100">
  <path d="M22,58 C90,36 190,72 278,44" fill="none" stroke="#C46A73" stroke-width="18" stroke-linecap="round" opacity="0.65"/>
  <path d="M22,58 C90,36 190,72 278,44" fill="none" stroke="#6E2232" stroke-width="7" stroke-linecap="round"/>
  <g stroke="#1F1A1C" stroke-width="6" stroke-linecap="round">
    <path d="M52,32 L64,70"/><path d="M92,30 L100,68"/><path d="M134,36 L138,74"/><path d="M176,40 L178,76"/><path d="M218,34 L214,72"/><path d="M256,26 L248,64"/>
  </g>
</svg>`);

console.log("wrote source SVGs");

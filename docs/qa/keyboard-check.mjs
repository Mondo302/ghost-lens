// Keyboard focus check for the landing, the lens catalog and the photo preview.
// Run: node docs/qa/keyboard-check.mjs [baseUrl] [playwrightCoreDir]
// Needs a static preview running (default http://localhost:5306/ghost-lens/) and playwright-core on disk.
import { createRequire } from "node:module";

const BASE = process.argv[2] ?? "http://localhost:5306/ghost-lens/";
const PW = process.argv[3] ?? "C:/Users/User/euroia-wt-google/node_modules/playwright-core";
const { chromium } = createRequire(import.meta.url)(PW);

const results = [];
const check = (name, ok, detail = "") => results.push({ name, ok, detail });

const browser = await chromium.launch({
  executablePath: "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.context().grantPermissions(["camera"]);
await page.goto(BASE);

const active = () =>
  page.evaluate(() => {
    const el = document.activeElement;
    return el ? `${el.tagName}|${el.getAttribute("aria-label") ?? el.textContent?.trim()}` : "none";
  });
const ring = () =>
  page.evaluate(() => {
    const s = getComputedStyle(document.activeElement);
    return `${s.outlineStyle} ${s.outlineWidth}`;
  });

// Landing: first Tab lands on the start button with a visible ring.
await page.keyboard.press("Tab");
check("landing: first tab stop is Start camera", (await active()).includes("Start camera"), await active());
check("landing: focus ring visible", /solid 3px/.test(await ring()), await ring());
console.log("landing first tab stop:", await active());
await page.getByRole("button", { name: "Start camera" }).click();
await page.getByRole("button", { name: "Browse and search lenses" }).waitFor({ timeout: 20000 });

// Catalog: open from the keyboard, Escape closes, focus returns to the opener.
const opener = page.getByRole("button", { name: "Browse and search lenses" });
await opener.focus();
await page.keyboard.press("Enter");
await page.locator("dialog.sheet[open]").waitFor({ state: "attached" });
check("catalog: focus moves inside the dialog", await page.evaluate(() => !!document.activeElement?.closest("dialog.sheet")), await active());
await page.keyboard.press("Escape");
await page.locator("dialog.sheet").waitFor({ state: "detached" });
check("catalog: Escape returns focus to opener", (await active()).includes("Browse and search lenses"), await active());

// Catalog close button also returns focus.
await opener.focus();
await page.keyboard.press("Enter");
await page.locator("dialog.sheet[open]").waitFor({ state: "attached" });
await page.getByRole("button", { name: "Close lenses" }).focus();
check("catalog: close button focus ring visible", /solid 3px/.test(await ring()), await ring());
await page.keyboard.press("Enter");
await page.locator("dialog.sheet").waitFor({ state: "detached" });
check("catalog: Close returns focus to opener", (await active()).includes("Browse and search lenses"), await active());

// Photo preview: Escape and Retake both return focus to the shutter.
const shutter = page.getByRole("button", { name: "Take a photo" });
for (const how of ["Escape", "Retake"]) {
  await shutter.focus();
  await page.keyboard.press("Enter");
  await page.locator("dialog.preview[open]").waitFor({ state: "attached", timeout: 10000 });
  check(`preview(${how}): focus moves inside the dialog`, await page.evaluate(() => !!document.activeElement?.closest("dialog.preview")), await active());
  if (how === "Escape") await page.keyboard.press("Escape");
  else {
    await page.getByRole("button", { name: "Retake" }).focus();
    check("preview: Retake focus ring visible", /solid 3px/.test(await ring()), await ring());
    await page.keyboard.press("Enter");
  }
  await page.locator("dialog.preview").waitFor({ state: "detached" });
  check(`preview: ${how} returns focus to Take a photo`, (await active()).includes("Take a photo"), await active());
}

await browser.close();
for (const r of results) console.log(`${r.ok ? "PASS" : "FAIL"}  ${r.name}${r.ok ? "" : `  (got ${r.detail})`}`);
const failed = results.filter((r) => !r.ok).length;
console.log(`${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);

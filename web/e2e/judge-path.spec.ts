import { readFile } from 'node:fs/promises'
import { test, expect, type Page } from '@playwright/test'

// The judge path on the static (GitHub Pages) build: open, start the fake camera, pick lenses,
// search the catalog, try your own lens, take a photo. Every test also fails on any console error
// other than MediaPipe's informational XNNPACK line (Chromium logs it at error level).
const ALLOWED_CONSOLE = [/INFO: Created TensorFlow Lite XNNPACK delegate/]
const LENS_FAILED = 'This lens did not load'

// A real 1x1 PNG, written from bytes (no file on disk).
const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
)
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]

let consoleErrors: string[] = []

test.beforeEach(async ({ page }) => {
  consoleErrors = []
  page.on('console', (m) => {
    if (m.type() === 'error' && !ALLOWED_CONSOLE.some((r) => r.test(m.text()))) consoleErrors.push(m.text())
  })
  page.on('pageerror', (e) => consoleErrors.push(`pageerror: ${e.message}`))
})

test.afterEach(() => {
  expect(consoleErrors, 'console errors during the test').toEqual([])
})

async function startCamera(page: Page) {
  await page.goto('./')
  await page.getByRole('button', { name: 'Start camera' }).click()
  await expect(page.getByRole('img', { name: 'Camera preview with the selected lens' })).toBeVisible()
}

const tray = (page: Page) => page.getByRole('list', { name: 'Lenses' })
const status = (page: Page) => page.locator('p.status[role="status"]')

// Wait until the face tracker has loaded and reported. Before that, the tracker's own status
// replaces a lens error within moments, so a broken lens picked too early would go unseen.
async function waitForTracker(page: Page) {
  await expect(status(page)).toContainText('No face found', { timeout: 20_000 })
}

async function openCatalog(page: Page) {
  await page.getByRole('button', { name: 'Browse and search lenses' }).click()
  const sheet = page.getByRole('dialog', { name: 'Lenses' })
  await expect(sheet).toBeVisible()
  await expect(sheet.locator('.grid[aria-busy="true"]')).toHaveCount(0)
  return sheet
}

test('landing shows Start camera and the privacy line', async ({ page }) => {
  await page.goto('./')
  await expect(page.getByRole('heading', { name: 'Ghost Lens' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Start camera' })).toBeEnabled()
  await expect(page.getByText('Video never leaves your device.')).toBeVisible()
})

test('Start camera opens the live view and the tracker reports no face', async ({ page }) => {
  await startCamera(page)
  // The fake camera shows a test pattern, so a working tracker must end at "no face".
  await expect(status(page)).toContainText('No face found', { timeout: 20_000 })
})

test('tray has at least 8 lenses and every thumbnail loads', async ({ page }) => {
  await startCamera(page)
  const items = tray(page).locator('button.tray-item:not(.none)')
  await expect.poll(() => items.count()).toBeGreaterThanOrEqual(8)
  const imgs = tray(page).locator('button.tray-item img')
  const n = await imgs.count()
  expect(n).toBeGreaterThanOrEqual(8)
  for (let i = 0; i < n; i++) {
    const img = imgs.nth(i)
    await img.scrollIntoViewIfNeeded()
    await expect
      .poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0), {
        message: `thumbnail ${i} loaded`,
      })
      .toBe(true)
  }
})

test('selecting each lens never shows the lens-failed message', async ({ page }) => {
  await startCamera(page)
  await waitForTracker(page)
  const items = tray(page).locator('button.tray-item:not(.none)')
  await expect.poll(() => items.count()).toBeGreaterThanOrEqual(8)
  const n = await items.count()
  for (let i = 0; i < n; i++) {
    const item = items.nth(i)
    const name = (await item.innerText()).trim()
    await item.click()
    await expect(item, `${name} selected`).toHaveAttribute('aria-pressed', 'true')
    // Give the pack and its images time to load, then confirm no failure was reported.
    await page.waitForTimeout(600)
    await expect(status(page), `${name} loaded`).not.toContainText(LENS_FAILED)
  }
})

// Typed key by key with no Enter and no button press: a judge expects the grid to filter as they type.
test('catalog search filters as you type, and clearing the box brings the full list back', async ({ page }) => {
  await startCamera(page)
  const sheet = await openCatalog(page)
  const all = await sheet.locator('.card-name').count()
  const box = sheet.getByLabel('Search lenses')
  await box.pressSequentially('ghost', { delay: 40 })
  await expect(sheet.locator('.card-name')).toHaveText(['Ghost'])
  // The count is announced once typing settles (a polite live region, not one message per key).
  await expect(sheet.getByRole('status').filter({ hasText: 'match' })).toHaveText('1 lens matches “ghost”')
  await box.fill('')
  await expect(sheet.locator('.card-name')).toHaveCount(all)
})

test('a category chip filters the catalog to that category', async ({ page }) => {
  await startCamera(page)
  const sheet = await openCatalog(page)
  const all = await sheet.locator('.card-name').count()
  expect(all).toBeGreaterThanOrEqual(8)
  await sheet.getByRole('group', { name: 'Categories' }).getByRole('button', { name: 'Retro' }).click()
  await expect.poll(() => sheet.locator('.card-name').count()).toBeLessThan(all)
  const metas = await sheet.locator('.card-meta').allInnerTexts()
  expect(metas.length).toBeGreaterThan(0)
  expect(new Set(metas)).toEqual(new Set(['Retro']))
})

test('a search with no match shows the empty message', async ({ page }) => {
  await startCamera(page)
  const sheet = await openCatalog(page)
  await sheet.getByLabel('Search lenses').fill('zzzqqq')
  await sheet.getByRole('button', { name: 'Search', exact: true }).click()
  await expect(sheet.getByText('No lenses match')).toBeVisible()
  await expect(sheet.locator('.card-name')).toHaveCount(0)
})

test('try your own lens: a valid pack is added and selected', async ({ page }) => {
  await startCamera(page)
  await waitForTracker(page)
  await page.getByRole('button', { name: 'Your lens', exact: true }).click()
  const sheet = page.getByRole('dialog', { name: 'Try your own lens' })
  await expect(sheet).toBeVisible()
  const pack = {
    version: 0,
    id: 'e2e-own-lens',
    name: 'E2E Own Lens',
    category: 'Spooky',
    layers: [{ type: 'sprite', src: 'e2e-dot.png', anchor: 'head', scale: 1, offset: [0, 0] }],
    triggers: [],
  }
  await sheet.locator('#pack-file').setInputFiles({
    name: 'lens.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(pack)),
  })
  await sheet.locator('#pack-images').setInputFiles({ name: 'e2e-dot.png', mimeType: 'image/png', buffer: TINY_PNG })
  await sheet.getByRole('button', { name: 'Try it on' }).click()
  await expect(sheet).toBeHidden()
  const own = tray(page).getByRole('button', { name: 'E2E Own Lens' })
  await expect(own).toHaveAttribute('aria-pressed', 'true')
  await page.waitForTimeout(600)
  await expect(status(page)).not.toContainText(LENS_FAILED)
})

test('try your own lens: a pack with script content shows one error sentence', async ({ page }) => {
  await startCamera(page)
  await page.getByRole('button', { name: 'Your lens', exact: true }).click()
  const sheet = page.getByRole('dialog', { name: 'Try your own lens' })
  const evil = {
    version: 0,
    id: 'evil',
    name: '<script>alert(1)</script>',
    category: 'Spooky',
    layers: [{ type: 'tint', color: '#000000', opacity: 0.1 }],
  }
  await sheet.locator('#pack-file').setInputFiles({
    name: 'lens.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(evil)),
  })
  await sheet.getByRole('button', { name: 'Try it on' }).click()
  await expect(sheet.locator('ul.errors li')).toHaveText(['The pack contains script code, which is not allowed.'])
  await expect(sheet).toBeVisible()
})

test('photo capture opens the preview and downloads a PNG', async ({ page }) => {
  await startCamera(page)
  await page.getByRole('button', { name: 'Take a photo' }).click()
  const preview = page.getByRole('dialog', { name: 'Your photo' })
  await expect(preview).toBeVisible()
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    preview.locator('a[download]').click(),
  ])
  expect(download.suggestedFilename()).toMatch(/^ghost-lens-.*\.png$/)
  const bytes = await readFile((await download.path())!)
  expect([...bytes.subarray(0, 8)]).toEqual(PNG_SIGNATURE)
  expect(bytes.length).toBeGreaterThan(1000)
})

test('Escape closes the catalog and the try-your-own sheet', async ({ page }) => {
  await startCamera(page)
  const catalog = await openCatalog(page)
  await page.keyboard.press('Escape')
  await expect(catalog).toBeHidden()
  await page.getByRole('button', { name: 'Your lens', exact: true }).click()
  const own = page.getByRole('dialog', { name: 'Try your own lens' })
  await expect(own).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(own).toBeHidden()
  // The live view is still usable after both sheets close.
  await expect(page.getByRole('button', { name: 'Take a photo' })).toBeEnabled()
})

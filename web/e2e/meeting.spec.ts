import { mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { test, expect, type Page } from '@playwright/test'

// Meeting mode, the example-lens download, and the tray when the network drops after the page loads.
const SHOTS = fileURLToPath(new URL('../../docs/qa/meeting', import.meta.url))

async function startCamera(page: Page) {
  await page.getByRole('button', { name: 'Start camera' }).click()
  await expect(page.getByRole('img', { name: 'Camera preview with the selected lens' })).toBeVisible()
}

test.beforeAll(async () => {
  await mkdir(SHOTS, { recursive: true })
})

test('M opens the guide, meeting view shows only the canvas, the hint fades once, Esc returns', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('./')
  await startCamera(page)
  await page.screenshot({ path: `${SHOTS}/1-live.png` })

  await page.keyboard.press('m')
  const guide = page.getByRole('dialog', { name: 'Use your lens in a meeting' })
  await expect(guide).toBeVisible()
  await page.screenshot({ path: `${SHOTS}/2-guide.png` })
  await guide.getByRole('button', { name: 'Start meeting view' }).click()

  const hint = page.locator('.meeting-hint')
  await expect(hint).toHaveText('Meeting view. Press Esc to come back.')
  await expect(hint).toHaveCSS('opacity', '1')
  await page.screenshot({ path: `${SHOTS}/3-meeting-start.png` })

  // Only the canvas is visible, full window.
  await expect(page.getByRole('list', { name: 'Lenses' })).toBeHidden()
  await expect(page.getByRole('button', { name: 'Browse and search lenses' })).toBeHidden()
  const box = await page.locator('canvas.stage').boundingBox()
  expect(box).toEqual({ x: 0, y: 0, width: 1280, height: 800 })

  // After about 3 s the hint is gone, and moving the mouse does not bring it back.
  await expect(hint).toHaveCSS('opacity', '0', { timeout: 5_000 })
  await page.mouse.move(200, 200)
  await page.mouse.move(600, 400, { steps: 5 })
  await page.waitForTimeout(500)
  await expect(hint).toHaveCSS('opacity', '0')
  await page.screenshot({ path: `${SHOTS}/4-meeting-after-mouse.png` })

  await page.keyboard.press('Escape')
  await expect(hint).toHaveCount(0)
  await expect(page.getByRole('list', { name: 'Lenses' })).toBeVisible()
  await page.screenshot({ path: `${SHOTS}/5-back.png` })
})

test('Download example lens saves lens.json and its image', async ({ page }) => {
  await page.goto('./')
  await startCamera(page)
  await page.getByRole('button', { name: 'Your lens', exact: true }).click()
  const names: string[] = []
  page.on('download', (d) => names.push(d.suggestedFilename()))
  await page.getByRole('button', { name: 'Download example lens' }).click()
  await expect.poll(() => names.sort(), { timeout: 10_000 }).toEqual(['lens.json', 'my-first-lens.png'])
  await page.screenshot({ path: `${SHOTS}/6-download.png` })
})

test('tray still lists lenses when the network drops after the page loads', async ({ page }) => {
  const loaded = page.waitForResponse(/lenses\/catalog\.json/)
  await page.goto('./')
  await loaded
  await page.route('**/*.json', (r) => r.abort('internetdisconnected'))
  await startCamera(page)
  const items = page.getByRole('list', { name: 'Lenses' }).getByRole('listitem')
  await expect.poll(() => items.count()).toBeGreaterThan(1)
  await expect(page.getByText('The lens catalog is offline')).toHaveCount(0)
})

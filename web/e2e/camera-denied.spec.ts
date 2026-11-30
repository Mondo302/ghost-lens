import { test, expect, chromium } from '@playwright/test'
import { BASE_URL } from '../playwright.config'

// A browser WITHOUT --use-fake-ui-for-media-stream and a context with no camera permission:
// the camera request is refused, and the landing must say so and offer Try again.
test('camera denied shows the blocked message and Try again', async () => {
  // channel 'chromium' = full Chromium in new headless mode. The default headless shell answers an
  // ungranted camera request with NotSupportedError, which no real browser does on a refusal.
  const browser = await chromium.launch({ channel: 'chromium', args: ['--use-fake-device-for-media-stream'] })
  try {
    const context = await browser.newContext({ permissions: [] })
    const page = await context.newPage()
    await page.goto(BASE_URL)
    await page.getByRole('button', { name: 'Start camera' }).click()
    const alert = page.getByRole('alert')
    await expect(alert).toContainText('Camera access is blocked.')
    await expect(alert).toContainText("Allow the camera in your browser's site settings")
    await expect(page.getByRole('button', { name: 'Try again' })).toBeEnabled()
    await expect(page.getByRole('img', { name: 'Camera preview with the selected lens' })).toHaveCount(0)
  } finally {
    await browser.close()
  }
})

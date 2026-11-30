import { defineConfig, devices } from '@playwright/test'

// End-to-end tests for the judge path, run against the static build served by `vite preview`.
// Build first with VITE_BASE=/ghost-lens/ (as on GitHub Pages): `VITE_BASE=/ghost-lens/ npm run build`.
// The fake camera flags make Chromium hand the page a synthetic video stream without a prompt.
const PORT = 5302
export const BASE_URL = `http://localhost:${PORT}/ghost-lens/`

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: BASE_URL,
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        launchOptions: {
          args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'],
        },
      },
    },
  ],
  webServer: {
    command: `npx vite preview --port ${PORT} --strictPort`,
    url: BASE_URL,
    env: { VITE_BASE: '/ghost-lens/' },
    reuseExistingServer: false,
    timeout: 60_000,
  },
})

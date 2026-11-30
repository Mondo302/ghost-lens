import { configDefaults, defineConfig } from "vitest/config";

// Unit tests only. The browser tests in e2e/ run with Playwright (`npm run e2e`), not with vitest.
export default defineConfig({
  test: { exclude: [...configDefaults.exclude, "e2e/**"] },
});

// Visual regression (npm run test:visual): full-page screenshots of the home page in 3 languages × 7 widths,
// compared with a baseline taken before the change (npm run test:visual:baseline on the old version).
// Baselines are big (≈50 MB) and machine-specific (fonts, GPU), so they stay out of git in .visual-baseline/.
// Chromium only; animations off, the 3D stand and the showroom photos masked (they move or load late).
import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.TEST_PORT ?? 4790);
const BASE = process.env.SITE_BASE ?? "/posmtrade-public-site/";

export default defineConfig({
  testDir: "tests-visual",
  timeout: 90_000,
  fullyParallel: true,
  workers: 3,
  reporter: "list",
  snapshotPathTemplate: ".visual-baseline/{arg}{ext}",
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.002, animations: "disabled", caret: "hide", scale: "css" } },
  use: { ...devices["Desktop Chrome"], baseURL: `http://localhost:${PORT}${BASE}`, reducedMotion: "reduce", deviceScaleFactor: 1 },
  webServer: process.env.VISUAL_NO_SERVER
    ? undefined
    : { command: `npx vite preview --port ${PORT} --strictPort`, url: `http://localhost:${PORT}${BASE}`, reuseExistingServer: true },
});

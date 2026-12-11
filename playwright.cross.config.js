// The same tests in the other two browser engines (npm run test:cross): Firefox and WebKit (Safari's engine – not the
// same as real Safari, which is checked by hand). Not part of the GitHub deploy check: there only Chromium is installed.
// Needs once: npx playwright install firefox webkit
import { defineConfig, devices } from "@playwright/test";
import base from "./playwright.config.js";

export default defineConfig({
  ...base,
  projects: [
    { name: "firefox", use: { ...devices["Desktop Firefox"], viewport: { width: 1440, height: 900 } } },
    { name: "webkit", use: { ...devices["Desktop Safari"], viewport: { width: 1440, height: 900 } } },
    { name: "webkit-iphone", use: { ...devices["iPhone 15"] } },
  ],
});

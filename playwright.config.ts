import { defineConfig, devices } from "@playwright/test";

const chromiumPath = process.env.PLAYWRIGHT_CHROMIUM_PATH;
const chromiumOverride = chromiumPath
  ? { launchOptions: { executablePath: chromiumPath } }
  : {};

export default defineConfig({
  testDir: "./tests/e2e",
  forbidOnly: !!process.env.CI,
  use: { locale: "es-ES", baseURL: "http://127.0.0.1:4173/playlist-forge/" },
  webServer: [
    {
      command: "npm run preview",
      url: "http://127.0.0.1:4173/playlist-forge/",
      reuseExistingServer: !process.env.CI,
    },
    // Fake public Client ID exclusively for the dev-only OAuth simulation.
    {
      command: "npm run dev",
      url: "http://127.0.0.1:5173/playlist-forge/",
      reuseExistingServer: false,
      env: { VITE_SPOTIFY_CLIENT_ID: "00000000000000000000000000000000" },
    },
  ],
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], ...chromiumOverride },
    },
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
    { name: "mobile", use: { ...devices["Pixel 7"], ...chromiumOverride } },
  ],
});

import { defineConfig, devices } from "@playwright/test";

const base = process.env["BASE_PATH"] ?? "";

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  // The computers that run the checks on GitHub are much slower.
  timeout: process.env["CI"] ? 45_000 : 15_000,
  forbidOnly: Boolean(process.env["CI"]),
  use: { baseURL: `http://localhost:4458${base}/`, trace: "retain-on-failure" },
  webServer: {
    command: "npm run preview",
    url: `http://localhost:4458${base}/`,
    reuseExistingServer: !process.env["CI"],
  },
  projects: [
    { name: "chromium", use: devices["Desktop Chrome"] },
    { name: "firefox", use: devices["Desktop Firefox"] },
    { name: "webkit", use: devices["Desktop Safari"] },
  ],
});

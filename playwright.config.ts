import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests/e2e",
  workers: 1,
  timeout: 120000,
  use: {
    baseURL: "http://127.0.0.1:3111",
    channel: process.env.PLAYWRIGHT_CHANNEL || "chrome",
  },
  webServer: [
    { command: "node tests/fixture.mjs", url: "http://127.0.0.1:3112" },
    {
      command:
        "node node_modules/next/dist/bin/next start -H 127.0.0.1 -p 3111",
      url: "http://127.0.0.1:3111",
      env: {
        SUPABASE_URL: "http://127.0.0.1:3112",
        SUPABASE_PUBLISHABLE_KEY: "test-public-key",
        SUPABASE_SECRET_KEY: "test-only-key",
        PAPEROS_OWNER_USER_ID: "12121212-aaaa-4444-9999-121212121212",
        PAPEROS_DEFAULT_MAILBOX_SLUG: "home",
        PAPEROS_HOURLY_LIMIT: "50",
      },
    },
  ],
});

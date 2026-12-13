import { defineConfig } from "@playwright/test";

const port = 3127;
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: "./tests",
  use: { baseURL, browserName: "chromium" },
  webServer: {
    command: `pnpm --filter @publira/intl build && pnpm exec next build && pnpm exec next start --hostname 127.0.0.1 --port ${port}`,
    timeout: 120_000,
    url: `${baseURL}/en/locale-only`,
  },
});

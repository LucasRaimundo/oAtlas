import { defineConfig, devices } from "@playwright/test";

// Portas próprias: os testes não disputam a 3000 do servidor local nem a 8000 do ortelius.
const API_PORT = 8787;
const WEB_PORT = 3100;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "celular", use: { ...devices["Pixel 7"] } },
  ],
  webServer: [
    {
      command: `node e2e/fixtures/api.mjs ${API_PORT}`,
      url: `http://localhost:${API_PORT}/v1/entities/imperio-romano`,
      reuseExistingServer: !process.env.CI,
    },
    {
      // Build de produção próprio, em .next-e2e: a rewrite de /midia é fixada no build e aponta para a API de
      // mentira; o .next do desenvolvimento fica intacto.
      command: `npm run build && npx next start -p ${WEB_PORT}`,
      url: `http://localhost:${WEB_PORT}/entidade/imperio-romano`,
      env: { ORTELIUS_API_URL: `http://localhost:${API_PORT}`, NEXT_DIST_DIR: ".next-e2e" },
      timeout: 240_000,
      reuseExistingServer: !process.env.CI,
    },
  ],
});

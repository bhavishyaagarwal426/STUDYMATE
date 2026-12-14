import {defineConfig, devices} from '@playwright/test';

export default defineConfig({
  testDir: './e2e', fullyParallel: true, forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', {open: 'never'}]],
  use: {baseURL: 'http://127.0.0.1:3000', trace: 'retain-on-failure'},
  webServer: {command: 'pnpm build && pnpm start', url: 'http://127.0.0.1:3000/en', timeout: 240000, reuseExistingServer: !process.env.CI},
  projects: [{name: 'desktop', use: {...devices['Desktop Chrome']}}, {name: 'mobile', use: {...devices['iPhone SE'], defaultBrowserType: 'chromium'}}]
});

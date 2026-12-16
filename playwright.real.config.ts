import { defineConfig } from '@playwright/test';

const baseURL = (process.env.ROUTINE_E2E_BASE_URL || 'http://localhost:3100').replace(/\/$/, '');

export default defineConfig({
  testDir: '.',
  testMatch: ['documents-real.spec.ts', 'products-real.spec.ts', 'tasks-real.spec.ts', 'notes-real.spec.ts', 'tickets-real.spec.ts', 'activity-feed-real.spec.ts', 'orders-real.spec.ts', 'reports-real.spec.ts', 'super-admin-real.spec.ts', 'companies-realtime.spec.ts', 'companies-export.spec.ts', 'companies-write.spec.ts', 'preview-panel-write.spec.ts', 'companies-views.spec.ts', 'companies-board.spec.ts', 'companies-acceptance.spec.ts'],
  globalSetup: './playwright.real.setup.ts',
  timeout: 120000,
  expect: { timeout: 20000 },
  workers: 1, // Sequential execution for isolated test account flow
  use: {
    headless: true,
    baseURL,
    viewport: { width: 1440, height: 900 },
    actionTimeout: 20000,
    navigationTimeout: 30000,
  },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium' } },
  ],
});

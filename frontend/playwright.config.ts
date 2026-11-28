import { defineConfig, devices } from '@playwright/test'

/** Visual capture harness: backend (seeded, in-memory DB) + vite dev server, Chromium at 1280×800. */
export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:5173',
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } } }],
  webServer: [
    {
      command: 'cd ../backend && DEMO_PANEL=1 DB_URL=sqlite:// uv run uvicorn app.main:app --port 8000',
      url: 'http://localhost:8000/api/health',
      // Always a fresh backend so captures start from seed data (an existing :8000 makes the run fail fast).
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command: 'npm run dev -- --port 5173 --strictPort',
      url: 'http://localhost:5173',
      reuseExistingServer: true,
      timeout: 60_000,
    },
  ],
})

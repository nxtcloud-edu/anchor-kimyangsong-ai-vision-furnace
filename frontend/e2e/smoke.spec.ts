import { expect, test } from '@playwright/test'

/** E2E smoke: backend (DEMO_PANEL=1, in-memory DB, mock models) + vite dev server via playwright.config.ts. */
test('hand alarm reaches home within 3s', async ({ page, request }) => {
  await page.goto('/')
  await expect(page.getByText('시작 대기')).toBeVisible()
  await request.post('/api/demo/scenario', { data: { name: 'hand_in_chamber' } })
  await expect(page.getByText('경보 — 손 감지')).toBeVisible({ timeout: 3000 })
})

test('camera stack mode shows TOO TALL', async ({ page, request }) => {
  await request.post('/api/demo/scenario', { data: { name: 'stack_too_tall' } })
  await page.goto('/settings/camera')
  await page.getByRole('button', { name: '적층 높이' }).click()
  await page.getByRole('switch', { name: 'AI 표시' }).click()
  await expect(page.getByText('경보 — TOO TALL')).toBeVisible({ timeout: 10_000 })
})

test('demo panel sits outside the stage and opens with Shift+D', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByTestId('demo-panel')).toHaveCount(0)
  await page.keyboard.press('Shift+D')
  const panel = page.getByTestId('demo-panel')
  await expect(panel).toBeVisible()
  expect(await page.getByTestId('stage').locator('[data-testid="demo-panel"]').count()).toBe(0)
})

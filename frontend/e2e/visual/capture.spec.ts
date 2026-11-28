import { expect, test, type Page } from '@playwright/test'
import { fileURLToPath } from 'node:url'

/**
 * One test per reference screen/state. Saves the 1280×800 stage to e2e/visual/out/<NNN>.png
 * for side-by-side comparison with docs/reference/screens/<NNN>.png.
 */
const OUT = fileURLToPath(new URL('./out/', import.meta.url))

// Reference screenshots show 오후 4:41.
const REF_TIME = new Date('2026-11-27T16:41:00+09:00')

async function open(page: Page, path: string) {
  await page.clock.setFixedTime(REF_TIME)
  await page.goto(path)
  await expect(page.getByText('연결됨')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

async function capture(page: Page, name: string) {
  await page.getByTestId('stage').screenshot({ path: `${OUT}${name}.png`, animations: 'disabled' })
}

test('021 home top bar (idle)', async ({ page }) => {
  await open(page, '/')
  await capture(page, '021')
})

test('002 settings layout (idletemp)', async ({ page }) => {
  await open(page, '/settings/idletemp')
  await expect(page.getByRole('heading', { name: '유휴온도' })).toBeVisible()
  await expect(page.getByText(/°C$/)).toBeVisible()
  await capture(page, '002')
})

// Shared components placed at reference coordinates (dev-only /__gallery fixture).
test('gallery: stepper, buttons, toggles (vs 002 / 013 / 016)', async ({ page }) => {
  await open(page, '/__gallery/controls')
  await expect(page.getByRole('textbox')).toBeVisible()
  await capture(page, 'gallery-controls')
})

test('gallery: modal (vs 018)', async ({ page }) => {
  await open(page, '/__gallery/modal')
  await expect(page.getByRole('dialog')).toBeVisible()
  await capture(page, 'gallery-modal')
})

import { expect, test } from '@playwright/test'

test('create a card, then archive it', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: /new card/i }).click()
  await page.getByPlaceholder('Card title').fill('Smoke test card')
  await page.locator('.modal-enter').getByRole('button', { name: 'Add card' }).click()
  await expect(page.getByText('Smoke test card')).toBeVisible()

  await page.getByText('Smoke test card').click()
  await page.locator('.modal-enter').getByRole('button', { name: 'Archive' }).click()
  await expect(page.getByText('Smoke test card')).toHaveCount(0)
})

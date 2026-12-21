import { expect, test } from '@playwright/test'

test('protects the app and supports an explicit demo session', async ({ page }) => {
  await page.goto('/app/dashboard')
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible()
  await page.getByRole('button', { name: 'Continue in demo workspace' }).click()
  await expect(page.getByText('Data is stored in this browser only.')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Dashboard' })).toBeVisible()
})

test('SEO metrics update from entered content', async ({ page }) => {
  await page.goto('/app/dashboard')
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible()
  await page.getByRole('button', { name: 'Continue in demo workspace' }).click()
  await page.getByRole('link', { name: 'SEO Analyzer' }).click()
  await page.getByLabel('SEO title').fill('Remote work for teams')
  await page.getByLabel('Meta description').fill('A clear guide to remote work for modern teams.')
  await page.getByLabel('Content', { exact: true }).fill('# Remote work\n\nRemote work helps teams collaborate.')
  await page.getByLabel('Target keyword').fill('remote work')
  await expect(page.getByText('7', { exact: true })).toBeVisible()
  await expect(page.getByText('2', { exact: true })).toBeVisible()
})

test('missing Gemini configuration is reported instead of returning demo content', async ({ page }) => {
  await page.route('**/api/generate', route => route.fulfill({
    status: 503,
    contentType: 'application/json',
    body: JSON.stringify({ error: 'Gemini is not configured. Add GEMINI_API_KEY to the server environment.' }),
  }))
  await page.goto('/app/dashboard')
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible()
  await page.getByRole('button', { name: 'Continue in demo workspace' }).click()
  await page.getByRole('link', { name: 'AI Generator' }).click()
  await page.getByLabel('Topic / Brief').fill('Remote work')
  await page.getByRole('button', { name: 'Generate content' }).click()
  await expect(page.getByRole('alert')).toContainText(/Gemini is not configured/i)
  await expect(page.getByLabel('Generated content editor')).toHaveValue('')
})

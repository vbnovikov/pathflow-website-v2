import { test, expect } from '@playwright/test';

test.use({ javaScriptEnabled: false });

test('editorial pages provide document navigation and readable content without JavaScript', async ({ page }) => {
  await page.goto('/services/');
  await expect(page.getByRole('heading', { level: 1, name: 'Services' })).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#main$/);
  await page.getByRole('link', { name: /Connected websites/ }).click();
  await expect(page).toHaveURL(/\/services\/connected-websites\/$/);
  await expect(page.getByRole('heading', { level: 2, name: 'A clear path from visit to inquiry' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'Services' })).toBeVisible();
  await page.getByRole('link', { name: /Farm Financing Ontario case study/ }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'From inquiry to CRM' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'Farm Financing Ontario website homepage' })).toBeVisible();
  await expect(page.locator('canvas')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
});

test('the public catalogue and journal link to the right owners', async ({ page, request }) => {
  await page.goto('/products/');
  await expect(page.getByRole('link', { name: /Acquisitions/ })).toHaveAttribute('href', 'https://getpathflow.com/acquisitions/');
  await expect(page.getByRole('link', { name: /Acquisitions/ })).toHaveAttribute('target', '_blank');
  await expect(page.getByRole('link', { name: /Documents/ })).toHaveAttribute('href', '/solutions/documents/');
  await expect(page.getByRole('link', { name: /Documents/ })).toHaveAttribute('target', '_blank');
  await expect(page.getByRole('link', { name: /Pathfinder/ })).toHaveCount(0);
  await expect(page.locator('img[srcset]')).toHaveCount(1);
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Resources' }).click();
  await page.getByRole('link', { name: /What to Document Before an Automation Consultant Leaves/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'What to Document Before an Automation Consultant Leaves' })).toBeVisible();
  const catalogue = await request.get('/products.json');
  expect(catalogue.ok()).toBe(true);
  expect((await catalogue.json()).products.map(({ id }: { id: string }) => id).sort()).toEqual(['acquisitions', 'documents', 'platform']);
});

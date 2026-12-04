import { expect, test } from '@playwright/test';

test('the ambient field follows editorial sections within the device pixel budget', async ({ page }, info) => {
  await page.goto('/');
  const field = page.locator('.ambient-field');
  await expect(field).toHaveAttribute('data-ambient', 'canvas');
  await expect(field).toHaveAttribute('aria-hidden', 'true');
  await expect(field).toHaveCSS('pointer-events', 'none');

  for (const section of ['solutions', 'products', 'resources']) {
    await page.locator(`#${section}`).evaluate(element => {
      window.scrollTo({ top: window.scrollY + element.getBoundingClientRect().top, behavior: 'instant' });
    });
    await expect(field).toHaveAttribute('data-environment', section);
  }
  const pixels = await field.locator('canvas').evaluate(element => {
    const canvas = element as HTMLCanvasElement;
    return canvas.width * canvas.height;
  });
  expect(pixels).toBeGreaterThan(10_000);
  expect(pixels).toBeLessThanOrEqual(info.project.name === 'mobile' ? 180_000 : 360_000);
});

test('reduced motion keeps a static ambient layer and the portfolio in normal flow', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#products');
  const field = page.locator('.ambient-field');
  await expect(field).toHaveAttribute('data-ambient', 'static');
  await expect(field.locator('canvas')).toBeHidden();
  await expect(page.locator('#products [data-gallery]')).toHaveAttribute('data-view', 'static');
});

test('the scene lab tunes and can zero the ambient field for a section', async ({ page }) => {
  await page.goto('/lab/ecosystem');
  const field = page.locator('[data-ambient-preview]');
  await expect(field).toHaveAttribute('data-ambient', 'canvas');
  await page.locator('summary').filter({ hasText: 'Ambient background' }).click();
  await page.locator('#environment-state').selectOption('solutions');
  await field.scrollIntoViewIfNeeded();
  await expect(field).toHaveAttribute('data-environment', 'solutions');
  await page.locator('#ambient-opacity').fill('0');
  await field.scrollIntoViewIfNeeded();
  await expect(field).toHaveAttribute('data-ambient-occluded', '');
  await expect(field.locator('canvas')).toBeHidden();
  await page.locator('#ambient-opacity').fill('0.2');
  await field.scrollIntoViewIfNeeded();
  await expect(field.locator('canvas')).toBeVisible();
});

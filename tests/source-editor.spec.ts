import { expect, test } from '@playwright/test';

test('the source editor continues, changes files and resumes where it paused', async ({ page }) => {
  await page.setViewportSize({ width: 760, height: 700 });
  await page.clock.install();
  await page.goto('/');
  const editor = page.locator('[data-source-editor]');
  const viewport = editor.locator('[data-editor-live]');
  const content = editor.locator('[data-editor-content]');
  const filename = editor.locator('[data-editor-file]');
  const height = () => viewport.evaluate(element => element.clientHeight);

  await editor.scrollIntoViewIfNeeded();
  await expect(editor).toHaveAttribute('data-editor-playing', '');
  const initialHeight = await height();
  const initial = await content.textContent();
  const initialY = await page.evaluate(() => window.scrollY);
  await page.clock.runFor(3000);
  expect(await content.textContent()).not.toBe(initial);
  expect(await page.evaluate(() => window.scrollY)).toBe(initialY);

  const pause = editor.getByRole('button', { name: 'Pause code writing' });
  await expect(pause).toHaveCSS('clip-path', 'inset(50%)');
  await pause.press('Enter');
  const resume = editor.getByRole('button', { name: 'Resume code writing' });
  await expect(resume).toBeFocused();
  await expect(resume).toHaveCSS('clip-path', 'none');
  const paused = await content.textContent();
  await page.clock.runFor(2500);
  expect(await content.textContent()).toBe(paused);
  await resume.press('Enter');
  await pause.evaluate(button => (button as HTMLButtonElement).blur());
  await expect(pause).toHaveCSS('clip-path', 'inset(50%)');
  await page.clock.runFor(38_000);
  await expect(content.locator('.editor-file-break').first()).toHaveText('workflow.ts');
  await expect(filename).not.toHaveText('reconcile.ts');
  expect(await viewport.evaluate(element => element.scrollTop)).toBeGreaterThan(0);

  await page.clock.runFor(85_000);
  expect(await content.locator(':scope > *').count()).toBeLessThanOrEqual(88);
  expect(await height()).toBe(initialHeight);

  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(editor).not.toHaveAttribute('data-editor-playing', '');
  const hidden = await content.textContent();
  await page.clock.runFor(2000);
  expect(await content.textContent()).toBe(hidden);
  await page.evaluate(() => {
    Reflect.deleteProperty(document, 'hidden');
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(editor).toHaveAttribute('data-editor-playing', '');

  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await expect(editor).not.toHaveAttribute('data-editor-playing', '');
  const offscreen = await content.textContent();
  await page.clock.runFor(2000);
  expect(await content.textContent()).toBe(offscreen);

  await editor.scrollIntoViewIfNeeded();
  await expect(editor).toHaveAttribute('data-editor-playing', '');
  await page.clock.runFor(1200);
  expect(await content.textContent()).not.toBe(offscreen);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(viewport).toBeHidden();
  await expect(editor.locator('[data-editor-transcript]')).toBeVisible();
});

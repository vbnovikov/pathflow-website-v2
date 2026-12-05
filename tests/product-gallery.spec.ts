import { expect, test } from '@playwright/test';
import type { CDPSession } from '@playwright/test';

const galleryPath = '/lab/product-gallery';
const acquisitionsURL = 'https://getpathflow.com/acquisitions/';
const documentsURL = 'https://getpathflow.com/solutions/documents/';

async function swipe(client: CDPSession, fromX: number, fromY: number, dx: number, dy: number) {
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: fromX, y: fromY }] });
  for (let i = 1; i <= 9; i++) {
    const touchPoints = [{ x: fromX + dx * i / 9, y: fromY + dy * i / 9 }];
    await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints });
  }
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

test('rotates through the 3D exhibits by drag, click, controls and keyboard', async ({ page }, info) => {
  test.skip(info.project.name === 'mobile', 'Small screens use the HTML gallery.');
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto(galleryPath);
  const gallery = page.locator('[data-gallery]');
  const stage = page.getByRole('region', { name: 'Interactive product gallery' });
  await expect(gallery).toHaveAttribute('data-view', '3d');
  await expect(gallery).toHaveAttribute('data-selected', 'acquisitions');

  const bounds = (await stage.boundingBox())!;
  await page.mouse.click(bounds.x + bounds.width * 0.74, bounds.y + bounds.height * 0.44);
  await expect(gallery).toHaveAttribute('data-selected', 'dataloader');
  await stage.press('Home');
  await expect(gallery).toHaveAttribute('data-selected', 'acquisitions');
  await page.getByRole('button', { name: 'Previous product' }).click();
  await expect(gallery).toHaveAttribute('data-selected', 'forms');
  await page.getByRole('button', { name: 'Next product' }).click();
  await expect(gallery).toHaveAttribute('data-selected', 'acquisitions');
  await expect.poll(() => stage.evaluate(element => !!element.querySelector('canvas')?.width)).toBe(true);

  const x = bounds.x + bounds.width * 0.61;
  const y = bounds.y + bounds.height * 0.48;
  await page.waitForTimeout(550); // Let the control transition finish before measuring the drag.
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - bounds.width * 0.28, y, { steps: 12 });
  await expect(stage).toHaveAttribute('data-dragging', '');
  await expect(gallery).toHaveAttribute('data-selected', 'acquisitions');
  await page.waitForTimeout(120); // A held release snaps to the nearest exhibit without a fling.
  await page.mouse.up();
  await expect(gallery).toHaveAttribute('data-selected', 'dataloader');
  await stage.press('ArrowRight');
  await expect(gallery).toHaveAttribute('data-selected', 'documents');
  await expect(page.getByRole('link', { name: 'Visit Pathflow Documents' })).toHaveAttribute('href', documentsURL);

  await page.getByText('Scene controls').click();
  await page.getByLabel('Reflection intensity').fill('0.25');
  await expect(page.locator('output[for="gallery-reflection"]')).toHaveText('0.25');

  await page.context().route(acquisitionsURL, route => route.fulfill({ body: 'Pathflow Acquisitions' }));
  await page.goto(galleryPath);
  await expect(gallery).toHaveAttribute('data-view', '3d');
  await expect(gallery).toHaveAttribute('data-selected', 'acquisitions');
  const opening = (await stage.boundingBox())!;
  const [product] = await Promise.all([
    page.waitForEvent('popup'),
    stage.click({ position: { x: opening.width / 2, y: opening.height * 0.43 } }),
  ]);
  await expect(product).toHaveURL(acquisitionsURL);
  await product.close();
  const [keyboardProduct] = await Promise.all([page.waitForEvent('popup'), stage.press('Enter')]);
  await expect(keyboardProduct).toHaveURL(acquisitionsURL);
  await expect(page).toHaveURL(/\/lab\/product-gallery\/?$/);
});

test('mobile uses native horizontal touch interaction and keeps vertical scrolling', async ({ page }, info) => {
  test.skip(info.project.name !== 'mobile', 'Uses the mobile Chromium touch emulation.');
  const requests: string[] = [];
  page.on('request', request => requests.push(request.url()));
  await page.goto(galleryPath);
  const gallery = page.locator('[data-gallery]');
  await expect(gallery).toHaveAttribute('data-view', 'static');
  const cover = page.locator('[data-exhibit="acquisitions"] img');
  const { x, y, width } = (await cover.boundingBox())!;
  const client = await page.context().newCDPSession(page);
  await swipe(client, x + width - 16, y + 160, -210, 0);
  await expect.poll(() => page.locator('[data-gallery-catalog]').evaluate(track => track.scrollLeft)).toBeGreaterThan(100);
  await swipe(client, 180, y + 320, 0, -210);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  await page.getByRole('button', { name: /Documents/ }).click();
  await expect(gallery).toHaveAttribute('data-selected', 'documents');
  await page.context().route(documentsURL, route => route.fulfill({ body: 'Pathflow Documents' }));
  const [product] = await Promise.all([
    page.waitForEvent('popup'),
    page.getByRole('link', { name: 'Visit Pathflow Documents' }).click(),
  ]);
  await expect(product).toHaveURL(documentsURL);
  await expect(page).toHaveURL(/\/lab\/product-gallery\/?$/);
  expect(requests.some(url => url.includes('/gallery/room.ts'))).toBe(false);
});

test('wide touch screens rotate the exhibition and can scroll down through the stage', async ({ browser, baseURL }, info) => {
  test.skip(info.project.name === 'mobile', 'Uses the wide-screen WebGL gallery.');
  const context = await browser.newContext({ baseURL, hasTouch: true, viewport: { width: 1100, height: 740 } });
  try {
    const page = await context.newPage();
    await page.goto(galleryPath);
    const gallery = page.locator('[data-gallery]');
    await expect(gallery).toHaveAttribute('data-view', '3d');
    const { x, y, width, height } = (await page.locator('[data-gallery-stage]').boundingBox())!;
    const client = await context.newCDPSession(page);
    await swipe(client, x + width * 0.65, y + height * 0.65, -315, 0);
    await expect(gallery).not.toHaveAttribute('data-selected', 'acquisitions');
    await swipe(client, x + width * 0.65, y + height * 0.65, 0, -190);
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
  } finally {
    await context.close();
  }
});

test('keeps the full catalogue available without JavaScript and under reduced motion', async ({ browser, baseURL, page }) => {
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false });
  const staticPage = await context.newPage();
  await staticPage.goto(galleryPath);
  await expect(staticPage.locator('.exhibit-copy').getByRole('link')).toHaveCount(6);
  await expect(staticPage.getByRole('link', { name: 'Explore Pathflow Acquisitions' })).toHaveAttribute('href', acquisitionsURL);
  await expect(staticPage.getByRole('heading', { name: 'Acquisitions' }).getByRole('link')).toHaveAttribute('href', acquisitionsURL);
  await expect(staticPage.getByRole('link', { name: 'Visit Pathflow Documents' })).toHaveAttribute('href', documentsURL);
  await context.close();

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(galleryPath);
  const gallery = page.locator('[data-gallery]');
  await expect(gallery).toHaveAttribute('data-view', 'static');
  await expect(gallery.locator('[data-gallery-autoplay]')).toBeHidden();
  await page.getByRole('button', { name: 'Previous product' }).click();
  await expect(gallery).toHaveAttribute('data-selected', 'forms');
  await expect(page.getByRole('link', { name: 'View Forms on the flagship' })).toHaveAttribute('href', '/#forms');
  const index = page.getByRole('navigation', { name: 'Exhibit index' });
  await page.context().route(acquisitionsURL, route => route.fulfill({ body: 'Pathflow Acquisitions' }));
  const [product] = await Promise.all([
    page.waitForEvent('popup'),
    index.getByRole('link', { name: 'Acquisitions', exact: true }).click(),
  ]);
  await expect(product).toHaveURL(acquisitionsURL);
  await expect(page).toHaveURL(/\/lab\/product-gallery\/?$/);
});

test('the homepage wall runs while idle, resumes after manual browsing and can be paused', async ({ page }, info) => {
  test.setTimeout(45_000);
  await page.goto('/#products');
  const gallery = page.locator('#products [data-gallery]');
  const mobile = info.project.name === 'mobile';
  await expect(gallery).toHaveAttribute('data-view', mobile ? 'static' : '3d');
  const display = gallery.locator(mobile ? '[data-gallery-catalog]' : '[data-gallery-stage]');
  await display.scrollIntoViewIfNeeded();
  if (!mobile) await display.hover();
  await expect(gallery).toHaveAttribute('data-selected', 'dataloader', { timeout: 16_000 });

  await gallery.getByRole('button', { name: 'Next product' }).click();
  await expect(gallery).toHaveAttribute('data-selected', 'documents');
  await expect(gallery).toHaveAttribute('data-selected', 'conversations', { timeout: 16_000 });

  const playback = gallery.locator('[data-gallery-autoplay]');
  await playback.click();
  await expect(playback).toHaveAccessibleName('Start automatic browsing');
  const selection = await gallery.getAttribute('data-selected');
  await page.clock.install();
  await page.clock.fastForward(8000);
  await expect(gallery).toHaveAttribute('data-selected', selection!);
});

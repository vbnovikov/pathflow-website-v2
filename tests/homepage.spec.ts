import { test, expect } from '@playwright/test';
import { defaultSequence } from '../src/scene/sequence';

const frameAt = (id: string) => defaultSequence.frames.find(frame => frame.id === id)!.at;

function startsBelowNavigation(element: Element) {
  const header = document.querySelector('.site-header')!.getBoundingClientRect();
  const gap = element.getBoundingClientRect().top - header.bottom;
  return Math.abs(header.top) < 1 && gap >= -1 && gap < 40;
}

test('renders the homepage and navigates to content', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Technology designed around your business.' })).toBeVisible();
  await expect(page.locator('.hero-description')).toHaveText('Pathflow develops software products, designs and builds websites, and engineers custom solutions for business automation, CRM integration and data engineering.');
  const navigation = page.getByRole('navigation', { name: 'Main navigation' });
  await expect(navigation).toBeVisible();
  await expect(page.locator('[data-product]')).toHaveCount(6);
  await page.getByRole('link', { name: 'Explore Pathflow', exact: true }).click();
  await expect(page).toHaveURL(/#work$/);
  await expect(page.locator('[data-client-reel]')).toBeInViewport();
  await expect(page.getByRole('heading', { name: 'Farm Financing Ontario' })).toHaveCount(0);
  await navigation.getByRole('link', { name: 'Products' }).click();
  await expect(page).toHaveURL(/#products$/);
  await expect(page.getByRole('heading', { name: 'Pathflow products' })).toBeVisible();
  await navigation.getByRole('link', { name: 'Resources' }).click();
  await expect(page).toHaveURL(/#resources$/);
  await expect(page.getByRole('heading', { name: 'Engineering journal' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
  await navigation.getByRole('link', { name: 'Work' }).click();
  await expect(page).toHaveURL(/\/work\/$/);
  await expect(page.locator('main a[href="/work/farm-financing-ontario/"]')).toBeVisible();
});

test('the hero fills the opening viewport and navigation stays above the content', async ({ page }, info) => {
  const mobile = info.project.name === 'mobile';
  if (!mobile) await page.setViewportSize({ width: 1691, height: 1268 });
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  const stage = mobile ? page.locator('.hero') : page.locator('[data-cinematic="on"] [data-stage]');
  await expect(stage).toBeVisible();
  await expect.poll(() => stage.evaluate(element => {
    const hero = element.getBoundingClientRect();
    const header = document.querySelector('.site-header')!.getBoundingClientRect();
    return Math.max(Math.abs(hero.top - header.bottom), Math.abs(hero.bottom - window.innerHeight));
  })).toBeLessThan(2);

  const navigation = page.getByRole('navigation', { name: 'Main navigation' });
  await navigation.getByRole('link', { name: 'Solutions' }).click();
  await expect(page).toHaveURL(/#solutions$/);
  await expect.poll(() => page.locator('#solutions').evaluate(startsBelowNavigation)).toBe(true);
  await expect(navigation).toBeInViewport();
});

test('refreshing from the product wall returns to the opening hero', async ({ page }) => {
  const homepage = '/?ref=refresh';
  const hero = page.getByRole('heading', { name: 'Technology designed around your business.' });
  const products = page.getByRole('heading', { name: 'Pathflow products' });
  await page.goto(homepage);

  await products.scrollIntoViewIfNeeded();
  await expect(products).toBeInViewport();
  await page.reload();
  await expect(hero).toBeInViewport();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);

  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Products' }).click();
  await expect(page).toHaveURL(`${homepage}#products`);
  await expect(products).toBeInViewport();
  await page.reload();
  await expect(page).toHaveURL(homepage);
  await expect(hero).toBeInViewport();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
});

test('product panels respond to keyboard focus', async ({ page }) => {
  const acquisitionsURL = 'https://getpathflow.com/acquisitions/';
  await page.context().route(acquisitionsURL, route => route.fulfill({ body: 'Pathflow Acquisitions' }));
  await page.goto('/');
  const panel = page.locator('[data-product="acquisitions"]');
  await panel.focus();
  await expect(panel).toBeFocused();
  await expect(page.locator('[data-scene]')).toHaveAttribute('data-active', 'acquisitions');
  const [product] = await Promise.all([page.waitForEvent('popup'), panel.press('Enter')]);
  await expect(product).toHaveURL(acquisitionsURL);
  await expect(page).toHaveURL('/');
});

test('the portfolio showcase opens the exhibit named by a product link', async ({ page }, info) => {
  await page.goto('/#documents');
  const gallery = page.locator('#products [data-gallery]');
  await expect(gallery).toHaveAttribute('data-view', info.project.name === 'mobile' ? 'static' : '3d');
  await expect(gallery).toHaveAttribute('data-selected', 'documents');
  await expect(gallery.getByRole('link', { name: 'Visit Pathflow Documents' })).toBeInViewport();
  if (info.project.name === 'desktop') {
    const stage = gallery.locator('[data-gallery-stage]');
    await expect(stage).toHaveCSS('border-top-width', '0px');
    expect(await stage.evaluate(element => {
      const bounds = element.getBoundingClientRect();
      return Math.abs(bounds.left) < 1 && Math.abs(bounds.right - document.documentElement.clientWidth) < 1;
    })).toBe(true);
  }
  await page.getByRole('button', { name: 'Next product' }).click();
  await expect(gallery).toHaveAttribute('data-selected', 'conversations');
  await page.evaluate(() => { window.location.hash = '#campaigns'; });
  await expect(gallery).toHaveAttribute('data-selected', 'campaigns');
  await expect(gallery.locator('#campaigns')).toBeFocused();
});

test('preserves editorial content and controls without JavaScript', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false });
  const page = await context.newPage(); await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Technology designed around your business.' })).toBeVisible();
  await expect(page.locator('[data-scene]')).toHaveAttribute('data-render', 'fallback');
  await expect(page.locator('[data-product]')).toHaveCount(6);
  await expect(page.locator('[data-cinematic="on"]')).toHaveCount(0);
  await expect(page.locator('#products [data-exhibit]')).toHaveCount(6);
  await expect(page.locator('#products [data-gallery-stage]')).toBeHidden();
  for (const chapter of ['design-title', 'flow-title', 'systems-title', 'orbit-title', 'resolution-title']) {
    await expect(page.locator(`#${chapter}`)).toBeVisible();
  }
  const design = page.locator('.cinema-design');
  await expect(design.getByRole('heading', { name: 'More from the leads you already have.' })).toBeVisible();
  await expect(design.locator('.chapter-copy p')).toHaveText('Reactivate dormant leads, automate follow-up and book more appointments through intelligent customer acquisition and CRM automation.');
  const acquisitions = design.getByRole('link', { name: 'Explore Pathflow Acquisitions' });
  await expect(acquisitions).toHaveAttribute('href', 'https://getpathflow.com/acquisitions/');
  await expect(acquisitions).toHaveAttribute('target', '_blank');
  const notifications = design.getByRole('figure', { name: 'Illustrative Pathflow Acquisitions notifications' });
  await expect(notifications.getByRole('listitem')).toHaveCount(3);
  await expect(notifications).toContainText('Lead reactivated');
  await expect(notifications.locator('figcaption, button')).toHaveCount(0);
  const editor = page.locator('[data-study="editor"]');
  await expect(editor.locator('[data-editor-transcript]')).toContainText('return { updates, conflicts, unchanged };');
  await expect(editor).toHaveAccessibleName('Illustrative TypeScript editor');
  await expect(editor.locator('figcaption, .editor-frame button')).toHaveCount(0);
  await expect(editor.locator('[data-editor-pause]')).toBeHidden();
  await expect(page.locator('[data-study="monitor"], [data-study="relief"]')).toHaveCount(0);
  await expect(page.locator('.case-study')).toHaveCount(0);
  await page.getByText('Data engineering & migration', { exact: true }).click();
  await expect(page.getByText('Map, clean and move business data', { exact: false })).toBeVisible();
  await expect(page.getByRole('link', { name: /How to Connect Website Lead Forms/ })).toBeVisible();
  await context.close();
});

test('falls back when WebGL 2 is unavailable', async ({ page }) => {
  await page.addInitScript(() => { const original = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function(this: HTMLCanvasElement, type: string, ...args: unknown[]) { if (type === 'webgl2') return null; return (original as Function).call(this, type, ...args); } as typeof original; });
  await page.goto('/');
  await expect(page.locator('[data-scene]')).toHaveAttribute('data-render', 'fallback');
  await expect(page.locator('[data-product="forms"]')).toBeVisible();
});

test('the development inspector exports parameters', async ({ page }) => {
  await page.goto('/lab/ecosystem');
  await expect(page.getByRole('heading', { name: 'Ecosystem lab' })).toBeVisible();
  await page.locator('#progress').fill(String(frameAt('relief')));
  await expect(page.locator('[data-cinema]')).toHaveAttribute('data-progress', frameAt('relief').toFixed(4));
  await expect(page.locator('#current-chapter')).toHaveText('Computation');
  await page.locator('#frame').selectOption({ label: 'Photograph and tonal contours' });
  await page.getByText('Editorial placement', { exact: true }).click();
  await page.locator('#placement').selectOption('studies.editor');
  await page.locator('#placement-width').fill('30');
  await expect(page.locator('[data-study="editor"]')).toHaveAttribute('style', /--study-width: 30\.00%/);
  await page.getByText('Scroll and shader settings', { exact: true }).click();
  await page.locator('#speed').fill('1.5');
  await page.getByRole('button', { name: 'Export JSON' }).click();
  await expect(page.locator('#config-output')).toContainText('"speed": 1.5');
});

test('the cinematic stage reverses its shared photographic transform', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === 'mobile', 'The mobile page uses static editorial chapters.');
  test.setTimeout(50_000);
  await page.setViewportSize({ width: 1280, height: 650 });
  await page.goto('/');
  const scene = page.locator('[data-cinema]');
  await expect(scene).toHaveAttribute('data-cinematic', 'on');
  const mountain = scene.locator('[data-photo="mountains"]');
  const image = await mountain.locator('img').evaluate(node => (node as HTMLImageElement).currentSrc);
  const travel = await scene.evaluate(node => ({
    start: node.getBoundingClientRect().top + window.scrollY - Number.parseFloat(getComputedStyle(node.querySelector<HTMLElement>('[data-stage]')!).top),
    distance: (node as HTMLElement).offsetHeight - node.querySelector<HTMLElement>('[data-stage]')!.offsetHeight,
  }));
  async function settleAt(progress: number) {
    await expect.poll(() => scene.evaluate((node, target) => {
      const { progress: current, targetProgress } = (node as HTMLElement).dataset;
      return Math.abs(Number(targetProgress) - target) < 0.002 && current === targetProgress;
    }, progress)).toBe(true);
  }
  async function scrub(progress: number) {
    await page.evaluate(y => window.scrollTo({ top: y, behavior: 'instant' }), travel.start + travel.distance * progress);
    await settleAt(progress);
  }
  async function wheel(steps: number[]) {
    let y = await page.evaluate(() => window.scrollY);
    for (const step of steps) {
      y += step;
      await page.mouse.wheel(0, step);
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(y);
      await settleAt((y - travel.start) / travel.distance);
    }
  }

  await page.mouse.move(12, 20);
  await expect(scene.locator('[data-opening-products] [data-product]')).toHaveCount(6);
  const photoPose = () => scene.locator('[data-photo]').evaluateAll(planes => planes.map(plane => {
    const style = (plane as HTMLElement).style;
    return [style.transform, style.getPropertyValue('--photo-crop'), style.opacity, style.zIndex];
  }));
  const opening = await photoPose();
  await wheel([120]);
  await expect(scene.locator('[data-copy="intro"]')).toHaveCSS('opacity', '1');
  await expect(scene.locator('[data-opening-products]')).toHaveCSS('opacity', '1');
  expect(await photoPose()).not.toEqual(opening);

  const designActions = scene.locator('.cinema-design [data-copy-actions]');
  await expect(designActions).toHaveAttribute('inert', '');
  await scrub(frameAt('design'));
  const recomposed = await mountain.evaluate(node => node.style.transform);
  await expect(scene).toHaveAttribute('data-chapter', 'Design');
  await expect(designActions).not.toHaveAttribute('inert');
  await expect(designActions).toBeInViewport({ ratio: 1 });
  const notifications = scene.locator('[data-study="acquisitions"]');
  await expect(notifications).toHaveCSS('opacity', '1');
  await expect(notifications.locator('figcaption, button')).toHaveCount(0);
  await expect(notifications).toBeInViewport({ ratio: 1 });
  await expect(notifications).toHaveAttribute('data-notifications-playing', '');
  await expect(notifications.getByText('Appointment booked')).toBeVisible();
  await scrub(frameAt('relief'));
  await expect(notifications).not.toHaveAttribute('data-notifications-playing', '');
  await expect(scene).toHaveAttribute('data-chapter', 'Computation');
  await expect(designActions).toHaveAttribute('inert', '');
  await expect(scene.locator('[data-scene]')).toHaveAttribute('data-relief', '');
  expect(await mountain.evaluate(node => node.style.transform)).not.toBe(recomposed);
  const editor = scene.locator('[data-study="editor"]');
  await expect(editor).toHaveCSS('opacity', '0.36');
  await expect(editor).not.toHaveAttribute('data-editor-playing', '');
  await scrub(frameAt('editor'));
  await expect(scene).toHaveAttribute('data-chapter', 'Computation');
  await expect(editor).toHaveCSS('opacity', '1');
  await expect(editor).toBeInViewport({ ratio: 1 });
  await expect(editor).toHaveAttribute('data-editor-playing', '');
  await expect(scene.locator('[data-scene]')).toHaveAttribute('data-relief', '');
  const editorPose = await editor.getAttribute('style');
  const editorPhoto = await mountain.evaluate(node => node.style.transform);
  await wheel([120, 120]);
  await expect(scene.locator('[data-copy="systems"]')).toHaveCSS('opacity', '1');
  await expect(editor).toHaveAttribute('style', editorPose!);
  expect(await mountain.evaluate(node => node.style.transform)).not.toBe(editorPhoto);
  await wheel([-120]);
  await expect(editor).toHaveAttribute('style', editorPose!);
  await scrub(frameAt('editor-hold'));
  await expect(editor).toHaveCSS('opacity', '1');
  await scrub(frameAt('swell'));
  await expect(scene).toHaveAttribute('data-chapter', 'Flow');
  await expect(editor).toBeHidden();
  await expect(editor).not.toHaveAttribute('data-editor-playing', '');
  await expect(scene.locator('[data-study="intake"]')).toHaveCSS('opacity', '1');
  await scrub(frameAt('orbit'));
  await expect(scene).toHaveAttribute('data-chapter', 'Orbit');
  await scrub(frameAt('handoff'));
  await expect(scene).toHaveAttribute('data-chapter', 'Resolution');
  await scrub(1);
  await expect(scene).toHaveAttribute('data-chapter', 'Introduction');
  await expect(scene.locator('[data-copy="intro"]')).toHaveCSS('opacity', '1');
  await expect(scene.locator('[data-opening-products]')).toHaveCSS('opacity', '1');
  expect(await photoPose()).toEqual(opening);
  await scrub(frameAt('design'));
  expect(await mountain.evaluate(node => node.style.transform)).toBe(recomposed);
  expect(await mountain.locator('img').evaluate(node => (node as HTMLImageElement).currentSrc)).toBe(image);
  await expect(notifications).toHaveAttribute('data-notifications-playing', '');
  await expect(notifications.getByText('Appointment booked')).toBeVisible();
  await scene.getByRole('link', { name: 'Skip introduction' }).click();
  await expect(page).toHaveURL(/#work$/);
  await expect.poll(() => page.locator('#work').evaluate(startsBelowNavigation)).toBe(true);

  const deepLink = await page.context().newPage();
  await deepLink.goto('/#solutions');
  await expect(deepLink.locator('[data-cinematic="on"]')).toBeVisible();
  await expect.poll(() => deepLink.locator('#solutions').evaluate(startsBelowNavigation)).toBe(true);
  await deepLink.close();
});

test('reduced motion uses the composed editorial sections in reading order', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('[data-cinematic="on"]')).toHaveCount(0);
  const headings = await page.locator('.cinema-chapter h2').evaluateAll(elements => elements.map(element => element.id));
  expect(headings).toEqual(['design-title', 'systems-title', 'flow-title', 'orbit-title', 'resolution-title']);
  await expect(page.locator('[data-editor-transcript]')).toContainText('export function reconcileRecords');
  await expect(page.locator('[data-editor-live]')).toBeHidden();
  await expect(page.locator('[data-editor-pause]')).toBeHidden();
  const notifications = page.locator('[data-study="acquisitions"]');
  await expect(notifications.getByRole('listitem')).toHaveCount(3);
  await expect(notifications).not.toHaveAttribute('data-notifications-playing', '');
});

test('a mouse-wheel step eases the artwork while the browser scrolls normally', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === 'mobile', 'The mobile page uses static editorial chapters.');
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function(this: HTMLCanvasElement, type: string, ...args: unknown[]) {
      return type === 'webgl2' ? null : (original as Function).call(this, type, ...args);
    } as typeof original;
  });
  await page.goto('/');
  const scene = page.locator('[data-cinema]');
  await expect(scene).toHaveAttribute('data-cinematic', 'on');
  await page.evaluate(() => document.fonts.ready);
  await page.mouse.move(12, 210);
  const observations = scene.evaluate((node, settleAfter) => new Promise<{ y: number; progress: number; target: number }[]>(resolve => {
    const samples: { y: number; progress: number; target: number }[] = [];
    const start = performance.now();
    let scrolled = 0;
    function record(now: number) {
      const { progress, targetProgress } = (node as HTMLElement).dataset;
      samples.push({ y: window.scrollY, progress: Number(progress), target: Number(targetProgress) });
      if (!scrolled && window.scrollY > 0) scrolled = now;
      if (scrolled ? now - scrolled > settleAfter : now - start > 2500) resolve(samples);
      else requestAnimationFrame(record);
    }
    requestAnimationFrame(record);
  }), defaultSequence.scrub * 1000 + 300);
  await page.mouse.wheel(0, 460);
  const samples = await observations;
  const settled = samples.at(-1)!;
  expect(settled.y).toBeGreaterThan(350);
  expect(settled.progress).toBeGreaterThan(0.1);
  expect(Math.abs(settled.progress - settled.target)).toBeLessThan(0.001);
  const eased = new Set(samples
    .filter(sample => sample.y > 0 && sample.progress > 0 && sample.progress < sample.target - 0.001)
    .map(sample => sample.progress));
  expect(eased.size).toBeGreaterThanOrEqual(2);
  await page.mouse.wheel(0, -460);
  await expect(scene).toHaveAttribute('data-progress', '0.0000');
});

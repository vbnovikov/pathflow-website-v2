import { expect, test } from '@playwright/test';

test('the approved logo roster is available without JavaScript', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false });
  try {
    const page = await context.newPage();
    await page.goto('/#clients');
    const reel = page.getByRole('region', { name: 'Selected clients & projects' });
    await expect(reel.getByRole('listitem')).toHaveCount(9);
    await expect(reel.getByRole('img', { name: 'Cashly' })).toHaveAttribute('src', /cashly.*\.webp/);
    await expect(reel.getByRole('link')).toHaveCount(0);
    await expect(reel.getByRole('button')).toHaveCount(0);
    expect(await reel.evaluate(section => {
      const sections = [...section.parentElement!.children].filter(child => child.matches('[data-cinema], section'));
      const index = sections.indexOf(section);
      return [sections[index - 1]?.hasAttribute('data-cinema'), sections[index + 1]?.id];
    })).toEqual([true, 'solutions']);

    const logos = await reel.getByRole('img').evaluateAll(images => images.map(node => {
      const image = node as HTMLImageElement;
      return { src: image.src, width: image.width, height: image.height, alt: image.alt };
    }));
    await Promise.all(logos.map(async ({ src, width, height, alt }) => {
      expect(width * height, alt).toBeGreaterThan(0);
      const response = await context.request.get(src);
      expect(response.ok(), alt).toBe(true);
      expect(response.headers()['content-type']).toMatch(/^image\/webp/);
    }));
  } finally {
    await context.close();
  }
});

test('the reel loops at a constant rate and suspends without losing its position', async ({ page }) => {
  await page.goto('/#clients');
  const reel = page.locator('[data-client-reel]');
  const track = reel.locator('[data-reel-track]');
  const state = () => track.evaluate(element => {
    const animation = element.getAnimations()[0];
    return { running: animation?.playState === 'running' && !animation.pending, time: Number(animation?.currentTime) };
  });
  await expect(reel).toHaveAttribute('data-reel-animated', '');
  await expect.poll(state).toMatchObject({ running: true });
  expect(await reel.evaluate(element => {
    const width = element.querySelector('[data-reel-roster]')!.getBoundingClientRect().width;
    const duration = element.querySelector('[data-reel-track]')!.getAnimations()[0]!.effect!.getTiming().duration;
    return width * 1000 / Number(duration);
  })).toBeCloseTo(41, 1);
  await expect(reel.getByRole('listitem')).toHaveCount(9);
  await expect(reel.locator('a, button')).toHaveCount(0);

  const windowBounds = (await reel.locator('[data-reel-window]').boundingBox())!;
  await page.mouse.move(windowBounds.x + windowBounds.width / 2, windowBounds.y + windowBounds.height / 2);
  const hoveredAt = (await state()).time;
  await expect.poll(async () => (await state()).time).toBeGreaterThan(hoveredAt);

  const seam = await track.evaluate(element => {
    const animation = element.getAnimations()[0]!;
    const duration = Number(animation.effect!.getTiming().duration);
    const viewport = element.parentElement!.getBoundingClientRect();
    const sample = (time: number) => {
      animation.currentTime = time;
      return [...element.querySelectorAll('img')].flatMap(image => {
        const rect = image.getBoundingClientRect();
        return rect.right > viewport.left + 3 && rect.left < viewport.right - 3 ? [[image.alt, rect.x] as const] : [];
      });
    };
    return { before: sample(duration - 1), after: sample(1) };
  });
  expect(seam.before.map(([name]) => name)).toEqual(seam.after.map(([name]) => name));
  seam.before.forEach(([, x], index) => expect(Math.abs(x - seam.after[index]![1])).toBeLessThan(0.15));

  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await expect.poll(state).toMatchObject({ running: false });
  const offscreenAt = (await state()).time;
  await reel.scrollIntoViewIfNeeded();
  await expect.poll(async () => (await state()).time).toBeGreaterThan(offscreenAt);

  const height = (await reel.boundingBox())!.height;
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(reel).not.toHaveAttribute('data-reel-animated', '');
  await expect(reel.locator('[data-reel-copy]')).toHaveCount(0);
  await expect(reel.getByRole('listitem')).toHaveCount(9);
  expect((await reel.boundingBox())!.height).toBeCloseTo(height);
});

test('touch screens can browse the reel horizontally and continue scrolling the page', async ({ page, context }, info) => {
  test.skip(info.project.name !== 'mobile', 'Uses Chromium touch emulation.');
  await page.goto('/#clients');
  const reel = page.locator('[data-client-reel]');
  const viewport = reel.locator('[data-reel-window]');
  const track = reel.locator('[data-reel-track]');
  await expect(viewport).toBeInViewport();
  await expect(reel).toHaveAttribute('data-reel-animated', '');
  const readTime = () => track.evaluate(element => {
    const animation = element.getAnimations()[0]!;
    return { time: Number(animation.currentTime), duration: Number(animation.effect!.getTiming().duration), playing: animation.playState === 'running' };
  });
  const before = await readTime();
  const bounds = (await viewport.boundingBox())!;
  const touch = await context.newCDPSession(page);
  const x = bounds.x + bounds.width * 0.8;
  const y = bounds.y + bounds.height / 2;
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  for (let index = 1; index <= 8; index++) {
    await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x - index * 24, y }] });
  }
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect.poll(readTime).toMatchObject({ playing: true });
  const after = await readTime();
  const timeAdvanced = (after.time - before.time + after.duration) % after.duration;
  expect(timeAdvanced * 41 / 1000).toBeGreaterThan(120);

  const start = await page.evaluate(() => window.scrollY);
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  for (let index = 1; index <= 8; index++) {
    await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - index * 18 }] });
  }
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(start + 60);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
});

import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';

const browser = await chromium.launch({
  headless: true,
  ...(process.env.PLAYWRIGHT_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHANNEL } : {}),
});
const base = process.env.CLOCK_PREVIEW_URL ?? 'http://127.0.0.1:6006/';
try {
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));

  for (const direction of ['auto', 'horizontal', 'vertical']) {
    // Reuse the page while resizing to verify the actual ResizeObserver path.
    await page.goto(`${base}?direction=${direction}`);
    for (const [width, height] of [[1200, 800], [1920, 1080], [390, 844], [800, 800]]) {
      await page.setViewportSize({ width, height });
      await page.waitForFunction(() => {
        const face = document.querySelector('[class*="single-clock"]');
        const root = document.querySelector('time')?.parentElement;
        return document.querySelectorAll('[class*="single-clock"]').length === 96
          && face?.getBoundingClientRect().width > 0
          && Math.abs(root.getBoundingClientRect().width - (innerWidth - 40)) < 1
          && Math.abs(root.getBoundingClientRect().height - (innerHeight - 40)) < 1;
      });
      // Allow the observer update and following layout to paint before measuring.
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      const columns = direction === 'horizontal' || (direction === 'auto' && width > height) ? 16 : 8;
      const geometry = await page.evaluate(columns => {
        const boxes = [...document.querySelectorAll('[class*="single-clock"]')].map(el => el.getBoundingClientRect());
        const left = Math.min(...boxes.map(b => b.left));
        const right = Math.max(...boxes.map(b => b.right));
        const top = Math.min(...boxes.map(b => b.top));
        const bottom = Math.max(...boxes.map(b => b.bottom));
        return {
          gapX: boxes[1].left - boxes[0].right,
          gapY: boxes[columns].top - boxes[0].bottom,
          centerX: (left + right) / 2,
          centerY: (top + bottom) / 2,
          left, right, top, bottom,
          pauseControls: [...document.querySelectorAll('button')].filter(b => /暂停|开启动画/.test(b.textContent)).length,
        };
      }, columns);
      const label = `${direction} ${width}x${height}`;
      assert.ok(Math.abs(geometry.gapX - geometry.gapY) < 0.75, `${label}: unequal spacing`);
      assert.ok(Math.abs(geometry.centerX - width / 2) < 0.75, `${label}: not horizontally centered`);
      assert.ok(Math.abs(geometry.centerY - height / 2) < 0.75, `${label}: not vertically centered`);
      assert.ok(geometry.left >= 19 && geometry.right <= width - 19 && geometry.top >= 19 && geometry.bottom <= height - 19, `${label}: overflow`);
      assert.equal(geometry.pauseControls, 0, `${label}: pause control present`);
      console.log(`PASS ${label}: equal gaps; center ${geometry.centerX},${geometry.centerY}; no pause control`);
      if (process.env.CLOCK_SCREENSHOT_DIR && direction === 'auto' && (width === 1920 || width === 390)) {
        await mkdir(process.env.CLOCK_SCREENSHOT_DIR, { recursive: true });
        await page.screenshot({ path: `${process.env.CLOCK_SCREENSHOT_DIR}/matrix-clock-${width > height ? 'horizontal' : 'vertical'}.png` });
      }
    }
  }
  assert.deepEqual(errors, [], 'Browser runtime errors');
} finally {
  await browser.close();
}

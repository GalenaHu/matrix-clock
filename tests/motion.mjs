import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const browser = await chromium.launch({
  headless: true,
  ...(process.env.PLAYWRIGHT_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHANNEL } : {}),
});
const base = process.env.CLOCK_PREVIEW_URL ?? 'http://127.0.0.1:6006/';
try {
  for (const direction of ['horizontal', 'vertical']) {
    const context = await browser.newContext({ viewport: { width: 1200, height: 800 }, timezoneId: 'Asia/Shanghai' });
    await context.addInitScript(() => {
      const NativeDate = Date;
      // This minute naturally chooses edge-align, then diagonal-align.
      const offset = new NativeDate(2026, 11, 10, 12, 23, 50).getTime() - NativeDate.now();
      window.Date = class extends NativeDate {
        constructor(...args) { super(...(args.length ? args : [NativeDate.now() + offset])); }
        static now() { return NativeDate.now() + offset; }
      };
      window.clockSequences = [];
      const nativeAnimate = Element.prototype.animate;
      Element.prototype.animate = function(frames, options) {
        const animation = nativeAnimate.call(this, frames, options);
        const record = { frames, options, finishedBeforeCancel: null, samples: [] };
        window.clockSequences.push(record);
        const nativeCancel = animation.cancel.bind(animation);
        animation.cancel = () => {
          record.finishedBeforeCancel = animation.playState === 'finished';
          record.cancelTiming = { currentTime: animation.currentTime, wall: Date.now(), elapsed: performance.now() };
          nativeCancel();
        };
        // Observe one first-batch hand per stage without modifying its playback.
        if (options.delay === 0 && !window.clockSequences.some(other => other !== record && other.options.id === options.id && other.options.delay === 0)) {
          const sample = () => {
            const progress = animation.effect.getComputedTiming().progress;
            if (progress !== null && progress >= 0) {
              const matrix = new DOMMatrixReadOnly(getComputedStyle(this).transform);
              const angle = Math.atan2(matrix.b, matrix.a) * 180 / Math.PI;
              record.samples.push(angle);
            }
            if (animation.playState === 'running' || animation.playState === 'pending') requestAnimationFrame(sample);
          };
          requestAnimationFrame(sample);
        }
        return animation;
      };
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(`${base}?direction=${direction}`);
    await page.waitForFunction(() => window.clockSequences.length === 384, null, { timeout: 10_000 });
    await page.waitForFunction(() => document.querySelector('[class*="single-clock"] > div').getAnimations().some(animation => animation.id.startsWith('clock-move-')));
    const handoff = await page.evaluate(() => {
      return [...document.querySelectorAll('[class*="single-clock"] > div')].flatMap(hand => {
        return hand.getAnimations().filter(animation => animation.id.startsWith('clock-move-')).map(animation => {
          return animation.effect.getKeyframes().map(frame => parseFloat(frame.transform.slice(7)));
        });
      });
    });
    assert.equal(handoff.length, 192);
    assert.ok(handoff.every(([from, to]) => Math.abs(to - from) <= 180), 'Alignment-to-digit handoff uses equivalent angles without extra turns');
    await page.waitForFunction(() => document.querySelector('time')?.textContent === '12:24', null, { timeout: 10_000 });
    const records = await page.evaluate(() => window.clockSequences.filter(record => record.options.id.startsWith('clock-align-')));
    assert.equal(records.length, 384);
    const groups = [...new Set(records.map(record => record.options.id))];
    assert.equal(groups.length, 2);
    for (const [phase, id] of groups.entries()) {
      const batch = records.filter(record => record.options.id === id);
      assert.equal(batch.length, 192);
      const delays = [...new Set(batch.map(record => record.options.delay))].sort((a, b) => a - b);
      delays.forEach((delay, index) => assert.ok(Math.abs(delay - index * 100) < 0.01, `${direction}: 100ms batches`));
      if (phase === 1) assert.ok(Math.abs(delays[delays.length - 1] - (direction === 'horizontal' ? 2000 : 1800)) < 0.01);
      for (const record of batch) {
        assert.equal(record.finishedBeforeCancel, true, `${direction}: sequence completed before replacement`);
        assert.deepEqual(record.frames.map(frame => frame.offset), [0, 1]);
        assert.equal(record.frames[0].easing, 'ease-in-out');
        const angles = record.frames.map(frame => parseFloat(frame.transform.slice(7)));
        assert.ok(angles[1] >= angles[0] && angles[1] - angles[0] < 360, 'Alignment must not reverse');
        assert.ok(record.options.delay + record.options.duration < 3000);
      }
      const endpoints = batch.map(record => parseFloat(record.frames[1].transform.slice(7)));
      const clockwiseDistance = (from, to) => ((to - from) % 360 + 360) % 360;
      for (let index = 0; index < endpoints.length; index += 2) {
        assert.ok(Math.abs(clockwiseDistance(endpoints[index], endpoints[index + 1]) - 180) < 0.001, 'Aligned hands form an opposite straight line');
        const difference = clockwiseDistance(endpoints[0], endpoints[index]);
        assert.ok(Math.min(difference, 360 - difference) < 0.001, 'Every face finishes at the shared alignment angle');
      }
      const monitored = batch.find(record => record.samples.length > 0);
      const observed = monitored.samples;
      let turn = 0;
      for (let index = 1; index < observed.length; index++) {
        const advance = ((observed[index] - observed[index - 1] + 540) % 360) - 180;
        assert.ok(advance >= -0.05, `${direction}: alignment reversed by ${advance}°`);
        turn += advance;
      }
      const expected = parseFloat(monitored.frames[1].transform.slice(7)) - parseFloat(monitored.frames[0].transform.slice(7));
      assert.ok(Math.abs(turn - expected) < 10, `${direction}: observed only alignment, without an extra rotation`);
      console.log(`PASS ${direction} phase ${phase + 1}: 100ms batches; full-duration ease-in-out alignment; shared straight line; no added rotation`);
    }
    assert.deepEqual(errors, []);
    console.log(`PASS ${direction}: next minute displayed; sequences released; no runtime errors`);
    await context.close();
  }
} finally {
  await browser.close();
}

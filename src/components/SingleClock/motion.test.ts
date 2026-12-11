import { describe, expect, it } from 'vitest';
import { getAlignmentKeyframes } from './motion';

describe('clockwise alignment', () => {
  it.each([
    { from: 0, target: 315 },
    { from: 200, target: 180 },
    { from: 315, target: 0 },
    { from: 315.000001, target: 315 },
  ])('aligns without reversing or adding a rotation from $from° toward $target°', ({ from, target }) => {
    const angles = getAlignmentKeyframes(from, target).map(frame => parseFloat(String(frame.transform).slice(7)));
    expect(angles[1] - angles[0]).toBeGreaterThanOrEqual(0);
    expect(angles[1] - angles[0]).toBeLessThan(360);
    expect(angles).toHaveLength(2);
    const targetError = ((angles[1] - target) % 360 + 360) % 360;
    expect(Math.min(targetError, 360 - targetError)).toBeLessThan(0.0001);
  });

  it.each([
    { from: 0, target: 315, aligned: 315 },
    { from: 270, target: 45, aligned: 405 },
    { from: -180, target: 270, aligned: -90 },
  ])('uses the entire duration to align $from° to an equivalent $target°', ({ from, target, aligned }) => {
    const frames = getAlignmentKeyframes(from, target);
    expect(frames).toEqual([
      { transform: `rotate(${from}deg)`, offset: 0, easing: 'ease-in-out' },
      { transform: `rotate(${aligned}deg)`, offset: 1 },
    ]);
  });
});

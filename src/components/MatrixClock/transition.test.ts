import { describe, expect, it } from 'vitest';
import { getPropagationBatch, getRadialTransition, getAlignmentTransition, getTransitionPlan } from './transition';

describe('radial transition phase budget', () => {
  it.each([0.2, 0.01, 0])('fits a short or late phase with %s seconds left', remaining => {
    const center = getRadialTransition(0, 7, remaining);
    const outer = getRadialTransition(7, 7, remaining);
    expect(center.delay).toBe(0);
    expect(center.duration).toBe(outer.duration);
    expect(outer.delay).toBeCloseTo(outer.duration);
    expect(outer.duration).toBeGreaterThanOrEqual(0);
    expect(outer.delay + outer.duration).toBeLessThanOrEqual(remaining);
    if (remaining > 0) {
      expect(outer.duration).toBeGreaterThan(0);
      expect(outer.delay + outer.duration).toBeGreaterThanOrEqual(remaining * 0.8);
    }
  });

  it('leaves a paint-frame margin before the next phase while keeping 100ms rings', () => {
    const outer = getRadialTransition(7, 7, 3);
    expect(outer.delay).toBe(0.7);
    expect(outer.delay + outer.duration).toBeCloseTo(2.968);
  });
});

describe('stage selection and propagation', () => {
  it('gives each of the four modes a quarter of the selection range', () => {
    expect([0.125, 0.375, 0.625, 0.875].map(random => getTransitionPlan(random).kind))
      .toEqual(['radial-line', 'radial-symmetric', 'edge-align', 'diagonal-align']);
    const plan = getTransitionPlan(0.625);
    expect(getTransitionPlan(0.625)).toEqual(plan);
    const origins = new Set(Array.from({ length: 100 }, (_, i) => getTransitionPlan((i + 0.5) / 100).origin));
    expect([...origins].sort()).toEqual([0, 1, 2, 3]);
    expect(plan.angle).toBeGreaterThanOrEqual(0);
    expect(plan.angle).toBeLessThan(360);
  });

  it.each([
    { kind: 'edge-align' as const, origin: 0, batches: [0, 0, 2, 2], maxBatch: 2 },
    { kind: 'edge-align' as const, origin: 1, batches: [3, 0, 0, 3], maxBatch: 3 },
    { kind: 'edge-align' as const, origin: 2, batches: [2, 2, 0, 0], maxBatch: 2 },
    { kind: 'edge-align' as const, origin: 3, batches: [0, 3, 3, 0], maxBatch: 3 },
    { kind: 'diagonal-align' as const, origin: 0, batches: [0, 3, 5, 2], maxBatch: 5 },
    { kind: 'diagonal-align' as const, origin: 1, batches: [3, 0, 2, 5], maxBatch: 5 },
    { kind: 'diagonal-align' as const, origin: 2, batches: [5, 2, 0, 3], maxBatch: 5 },
    { kind: 'diagonal-align' as const, origin: 3, batches: [2, 5, 3, 0], maxBatch: 5 },
  ])('propagates $kind from origin $origin', ({ kind, origin, batches, maxBatch }) => {
    const plan = { kind, origin, angle: 45, pattern: 0.5 };
    const corners = [[0, 0], [0, 3], [2, 3], [2, 0]];
    expect(corners.map(([row, column]) => getPropagationBatch(plan, { row, column, rows: 3, columns: 4 }).batch))
      .toEqual(batches);
    expect(getPropagationBatch(plan, { row: 0, column: 0, rows: 3, columns: 4 }).maxBatch).toBe(maxBatch);
  });

  it('keeps 100ms diagonal steps within a default three-second phase', () => {
    expect(getAlignmentTransition(1, 20, 3).delay).toBe(0.1);
    const outer = getAlignmentTransition(20, 20, 3);
    expect(outer.delay).toBe(2);
    expect(outer.duration).toBeCloseTo(0.968);
    expect(outer.delay + outer.duration).toBeCloseTo(2.968);
  });

  it.each([0.1, 0.01, 0])('compresses short alignment phases with %s seconds left', remaining => {
    const first = getAlignmentTransition(0, 20, remaining);
    const last = getAlignmentTransition(20, 20, remaining);
    expect(first.delay).toBe(0);
    expect(first.duration).toBe(last.duration);
    expect(last.duration).toBeGreaterThanOrEqual(0);
    expect(last.delay + last.duration).toBeLessThanOrEqual(remaining);
  });
});

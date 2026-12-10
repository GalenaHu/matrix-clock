import { afterEach, describe, expect, it, vi } from 'vitest';
import { getClockFrame, startClockTimeline } from './timeline';

const at = (h: number, m: number, s = 0) => new Date(2026, 11, 10, h, m, s).getTime();
afterEach(() => vi.useRealTimers());

describe('wall-time-derived animation phases', () => {
  it('shortens a delayed phase instead of letting animation drift past the minute', () => {
    const frame = getClockFrame(at(12, 34, 58), 3, true);
    expect(frame.targetTime).toBe(at(12, 35));
    expect(frame.random).toBeNull();
    expect(frame.transitionSeconds).toBe(2);
    expect(frame.nextUpdate).toBe(at(12, 35));
  });
  it('supports zero duration without a busy loop', () => {
    vi.useFakeTimers(); vi.setSystemTime(at(12, 34));
    const emit = vi.fn();
    const timeline = startClockTimeline(emit, { duration: 0 });
    vi.advanceTimersByTime(61_000);
    expect(emit.mock.lastCall?.[0].targetTime).toBe(at(12, 35));
    expect(emit.mock.calls.length).toBeLessThan(65);
    expect(vi.getTimerCount()).toBe(1);
    timeline.stop(); expect(vi.getTimerCount()).toBe(0);
  });
  it('uses the corrected wall clock after system time jumps', () => {
    vi.useFakeTimers(); vi.setSystemTime(at(12, 34));
    const emit = vi.fn();
    const timeline = startClockTimeline(emit);
    vi.setSystemTime(at(11, 9, 55)); vi.advanceTimersByTime(1000);
    expect(emit.mock.lastCall?.[0].targetTime).toBe(at(11, 9));
    expect(emit.mock.lastCall?.[0].status).toBe('done');
    timeline.stop();
  });
});

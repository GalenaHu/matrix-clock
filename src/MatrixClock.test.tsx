import { StrictMode } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import MatrixClock from './components/MatrixClock';

let reduced: boolean;
let mediaEvents: EventTarget;
const at = (hour: number, minute: number, second = 0) => new Date(2026, 11, 10, hour, minute, second);
const displayedTime = () => document.querySelector('time')?.textContent;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(at(12, 34));
  reduced = false;
  mediaEvents = new EventTarget();
  vi.stubGlobal('matchMedia', () => ({
    get matches() { return reduced; },
    addEventListener: mediaEvents.addEventListener.bind(mediaEvents),
    removeEventListener: mediaEvents.removeEventListener.bind(mediaEvents),
  }));
  Object.defineProperty(document, 'hidden', { configurable: true, value: false });
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('MatrixClock lifecycle and wall time', () => {
  it('advances the minute when first mounted after the animation cutoff', () => {
    vi.setSystemTime(at(12, 34, 55));
    render(<MatrixClock width={800} height={600} />);
    expect(displayedTime()).toBe('12:34');
    act(() => vi.advanceTimersByTime(6000));
    expect(displayedTime()).toBe('12:35');
  });

  it('owns one timer under StrictMode and releases it on unmount', () => {
    const view = render(<StrictMode><MatrixClock width={800} height={600} /></StrictMode>);
    expect(vi.getTimerCount()).toBe(1);
    view.unmount();
    expect(vi.getTimerCount()).toBe(0);
    act(() => vi.advanceTimersByTime(180_000));
    expect(vi.getTimerCount()).toBe(0);
  });

  it('replaces the old timer when duration changes', () => {
    const view = render(<MatrixClock width={800} height={600} duration={3} />);
    view.rerender(<MatrixClock width={800} height={600} duration={5} />);
    expect(vi.getTimerCount()).toBe(1);
    act(() => vi.advanceTimersByTime(61_000));
    expect(displayedTime()).toBe('12:35');
  });

  it('pauses in the background and resynchronizes immediately on return', () => {
    render(<MatrixClock width={800} height={600} />);
    act(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(vi.getTimerCount()).toBe(0);
    act(() => {
      vi.setSystemTime(at(13, 5, 55));
      Object.defineProperty(document, 'hidden', { configurable: true, value: false });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(displayedTime()).toBe('13:05');
    expect(vi.getTimerCount()).toBe(1);
    act(() => vi.advanceTimersByTime(6000));
    expect(displayedTime()).toBe('13:06');
  });

  it('resynchronizes a page restored from the back-forward cache', () => {
    render(<MatrixClock width={800} height={600} />);
    act(() => { vi.setSystemTime(at(14, 7)); window.dispatchEvent(new Event('pageshow')); });
    expect(displayedTime()).toBe('14:07');
    expect(vi.getTimerCount()).toBe(1);
  });

  it('handles midnight without keeping the previous day', () => {
    vi.setSystemTime(at(23, 59, 55));
    render(<MatrixClock width={800} height={600} />);
    act(() => vi.advanceTimersByTime(6000));
    expect(displayedTime()).toBe('00:00');
    expect(document.querySelector('time')?.dateTime).toBe(new Date(2026, 11, 11).toISOString());
  });

  it('keeps home callbacks aligned with animation start and completion', () => {
    const onStatusChanging = vi.fn();
    render(<MatrixClock width={800} height={600} duration={5} onStatusChanging={onStatusChanging} />);
    act(() => vi.advanceTimersByTime(45_000));
    expect(onStatusChanging.mock.calls.map(([value]) => value)).toEqual(['done', 'changing']);
    act(() => vi.advanceTimersByTime(15_000));
    expect(onStatusChanging.mock.calls.map(([value]) => value)).toEqual(['done', 'changing', 'done']);
  });

  it('supports live reduced-motion changes while continuing to tell time', () => {
    const status = vi.fn();
    render(<MatrixClock width={800} height={600} onStatusChanging={status} />);
    act(() => { reduced = true; mediaEvents.dispatchEvent(new Event('change')); });
    expect(screen.queryByRole('button')).toBeNull();
    status.mockClear();
    act(() => vi.advanceTimersByTime(61_000));
    expect(displayedTime()).toBe('12:35');
    expect(status).not.toHaveBeenCalledWith('changing');
  });

  it('allows pausing animation without freezing the clock', () => {
    const status = vi.fn();
    render(<MatrixClock width={800} height={600} onStatusChanging={status} />);
    fireEvent.click(screen.getByRole('button', { name: '暂停动画' }));
    expect(screen.getByRole('button', { name: '开启动画' })).toBeTruthy();
    status.mockClear();
    act(() => vi.advanceTimersByTime(61_000));
    expect(displayedTime()).toBe('12:35');
    expect(status).not.toHaveBeenCalledWith('changing');
  });
});

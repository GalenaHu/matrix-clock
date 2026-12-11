import { StrictMode } from 'react';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import MatrixClock from './components/MatrixClock';
import * as transitions from './components/MatrixClock/transition';

let reduced: boolean;
let mediaEvents: EventTarget;
const at = (hour: number, minute: number, second = 0) => new Date(2026, 11, 10, hour, minute, second);
const displayedTime = () => document.querySelector('time')?.textContent;
const hands = () => Array.from(document.querySelectorAll<HTMLElement>('[class*="single-clock"] > div'));
const originalAnimate = Object.getOwnPropertyDescriptor(Element.prototype, 'animate');
const newAnimation = () => ({ cancel: vi.fn() });
const animateHand = vi.fn<(frames: Keyframe[], options: KeyframeAnimationOptions) => ReturnType<typeof newAnimation>>(newAnimation);

beforeEach(() => {
  animateHand.mockClear();
  Object.defineProperty(Element.prototype, 'animate', { configurable: true, value: animateHand });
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
afterEach(() => {
  cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks();
  if (originalAnimate) Object.defineProperty(Element.prototype, 'animate', originalAnimate);
  else Reflect.deleteProperty(Element.prototype, 'animate');
});

describe('MatrixClock lifecycle and wall time', () => {
  it.each([
    { direction: 'horizontal' as const, columns: 16, rows: 6, maxDelay: 0.7 },
    { direction: 'vertical' as const, columns: 8, rows: 12, maxDelay: 0.6 },
  ])('spreads both transition phases in circular rings in $direction layout', ({ direction, columns, rows, maxDelay }) => {
    vi.spyOn(transitions, 'getTransitionPlan').mockReturnValue({ kind: 'radial-line', pattern: 0.4, angle: 45, origin: 0 });
    render(<MatrixClock width={800} height={600} direction={direction} />);
    expect(hands().every(hand => hand.style.transitionDelay === '0s')).toBe(true);

    for (const advance of [51_000, 3000]) {
      act(() => vi.advanceTimersByTime(advance));
      const pins = hands();
      const center = (rows / 2 - 1) * columns + columns / 2 - 1;
      const delayAt = (face: number) => parseFloat(pins[face * 2].style.transitionDelay);
      expect(pins.filter(hand => hand.style.transitionDelay === '0s')).toHaveLength(8);
      expect(delayAt(center)).toBe(0);
      expect(delayAt(center - 1)).toBe(0.1);
      expect(delayAt(center - columns)).toBe(0.1);
      // This diagonal sits in the second circular ring, not the first square ring.
      expect(delayAt(center - columns - 1)).toBe(0.2);
      for (const corner of [0, columns - 1, (rows - 1) * columns, rows * columns - 1]) {
        expect(delayAt(corner)).toBe(maxDelay);
      }
      for (let index = 0; index < pins.length; index += 2) {
        expect(pins[index].style.transitionDelay).toBe(pins[index + 1].style.transitionDelay);
        expect(parseFloat(pins[index].style.transitionDuration)).toBeCloseTo(3 - maxDelay - 0.032);
        expect(parseFloat(pins[index].style.transitionDelay) + parseFloat(pins[index].style.transitionDuration))
          .toBeLessThanOrEqual(3);
      }
      expect(vi.getTimerCount()).toBe(1);
    }

    act(() => vi.advanceTimersByTime(3000));
    expect(hands().every(hand => hand.style.transitionDelay === '0s' && hand.style.transitionDuration === '3s')).toBe(true);
    act(() => vi.advanceTimersByTime(3000));
    expect(displayedTime()).toBe('12:35');
    expect(hands().every(hand => hand.style.transitionDelay === '0s' && hand.style.transitionDuration === '0s')).toBe(true);
  });

  it.each([
    { kind: 'edge-align' as const, direction: 'horizontal' as const, maxDelay: 0.5 },
    { kind: 'edge-align' as const, direction: 'vertical' as const, maxDelay: 1.1 },
    { kind: 'diagonal-align' as const, direction: 'horizontal' as const, maxDelay: 2 },
    { kind: 'diagonal-align' as const, direction: 'vertical' as const, maxDelay: 1.8 },
  ])('runs and releases a complete $kind sequence in $direction layout', ({ kind, direction, maxDelay }) => {
    vi.spyOn(transitions, 'getTransitionPlan').mockReturnValue({ kind, pattern: 0.4, angle: 45, origin: 0 });
    const view = render(<MatrixClock width={800} height={600} direction={direction} />);
    act(() => vi.advanceTimersByTime(51_000));
    expect(animateHand).toHaveBeenCalledTimes(192);
    const calls = animateHand.mock.calls;
    expect(calls[0][1].delay).toBe(0);
    expect(calls[calls.length - 1][1].delay).toBeCloseTo(maxDelay * 1000);
    for (const [frames, options] of calls) {
      expect(options.duration).toBeCloseTo((3 - maxDelay - 0.032) * 1000);
      expect(frames.map(frame => frame.offset)).toEqual([0, 1]);
      expect(frames[0].easing).toBe('ease-in-out');
      const endpoint = parseFloat(String(frames[1].transform).slice(7));
      expect([45, 225]).toContain(((endpoint % 360) + 360) % 360);
    }
    const firstAnimations = animateHand.mock.results.map(result => result.value);
    act(() => vi.advanceTimersByTime(3000));
    expect(animateHand).toHaveBeenCalledTimes(384);
    expect(firstAnimations.every(animation => animation.cancel.mock.calls.length === 1)).toBe(true);
    expect(vi.getTimerCount()).toBe(1);
    act(() => vi.advanceTimersByTime(3000));
    expect(animateHand.mock.results.slice(0, 384).every(result => result.value.cancel.mock.calls.length === 1)).toBe(true);
    expect(hands().every(hand => hand.style.transitionDelay === '0s' && hand.style.transitionDuration === '3s')).toBe(true);
    act(() => vi.advanceTimersByTime(3000));
    expect(displayedTime()).toBe('12:35');
    expect(animateHand.mock.results.every(result => result.value.cancel.mock.calls.length === 1)).toBe(true);
    view.unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('clears pending radial delays when animation is disabled or the page resumes', () => {
    const view = render(<MatrixClock width={800} height={600} />);
    act(() => vi.advanceTimersByTime(51_000));
    expect(hands().some(hand => parseFloat(hand.style.transitionDelay) > 0)).toBe(true);
    view.rerender(<MatrixClock width={800} height={600} animate={false} />);
    expect(hands().every(hand => hand.style.transitionDelay === '0s' && hand.style.transitionDuration === '0s')).toBe(true);
    view.rerender(<MatrixClock width={800} height={600} />);
    act(() => vi.advanceTimersByTime(60_000));
    expect(hands().some(hand => parseFloat(hand.style.transitionDelay) > 0)).toBe(true);
    act(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: true });
      document.dispatchEvent(new Event('visibilitychange'));
      vi.setSystemTime(at(13, 5, 55));
      Object.defineProperty(document, 'hidden', { configurable: true, value: false });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(displayedTime()).toBe('13:05');
    expect(hands().every(hand => hand.style.transitionDelay === '0s' && hand.style.transitionDuration === '0s')).toBe(true);
  });

  it.each([
    ['edge-align', 'radial-line'], ['diagonal-align', 'radial-symmetric'],
    ['radial-line', 'edge-align'], ['radial-symmetric', 'diagonal-align'],
  ] as const)('hands off %s to %s without replaying an extra full turn', (from, to) => {
    vi.spyOn(transitions, 'getTransitionPlan')
      .mockReturnValueOnce({ kind: from, pattern: 0.4, angle: 315, origin: 0 })
      .mockReturnValueOnce({ kind: to, pattern: 0.7, angle: 45, origin: 1 });
    render(<MatrixClock width={800} height={600} />);
    act(() => vi.advanceTimersByTime(51_000));
    const first = animateHand.mock.results.map(result => result.value);
    act(() => vi.advanceTimersByTime(3000));
    expect(first.every(animation => animation.cancel.mock.calls.length === 1)).toBe(true);
    const second = animateHand.mock.calls.slice(-192);
    expect(second).toHaveLength(192);
    for (const [frames] of second) {
      const angles = frames.map(frame => parseFloat(String(frame.transform).slice(7)));
      if (from.endsWith('align')) {
        // Alignment ends at the shared target without an additional rotation.
        expect([315, 495]).toContain(angles[0]);
      }
      if (to.startsWith('radial')) {
        expect(frames).toHaveLength(2);
        expect(Math.abs(angles[1] - angles[0])).toBeLessThanOrEqual(180);
      } else {
        expect(frames).toHaveLength(2);
        expect(frames.map(frame => frame.offset)).toEqual([0, 1]);
        expect(angles[1] - angles[0]).toBeGreaterThanOrEqual(0);
      }
    }
    expect(vi.getTimerCount()).toBe(1);
  });

  it('cancels in-flight alignment effects when disabled and releases them on unmount', () => {
    vi.spyOn(transitions, 'getTransitionPlan').mockReturnValue({ kind: 'diagonal-align', pattern: 0.5, angle: 45, origin: 0 });
    const view = render(<MatrixClock width={800} height={600} />);
    act(() => vi.advanceTimersByTime(51_000));
    const running = animateHand.mock.results.map(result => result.value);
    expect(running).toHaveLength(192);
    view.rerender(<MatrixClock width={800} height={600} animate={false} />);
    expect(running.every(animation => animation.cancel.mock.calls.length === 1)).toBe(true);
    expect(displayedTime()).toBe('12:34');
    view.unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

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

  it('keeps normal animation when the system requests reduced motion and renders no pause control', () => {
    reduced = true;
    const status = vi.fn();
    render(<MatrixClock width={800} height={600} onStatusChanging={status} />);
    expect(screen.queryByRole('button')).toBeNull();
    act(() => vi.advanceTimersByTime(51_000));
    expect(status).toHaveBeenCalledWith('changing');
    expect(displayedTime()).toBe('12:34');
  });

  it('still updates time when animation is disabled by the host application', () => {
    const status = vi.fn();
    render(<MatrixClock width={800} height={600} animate={false} onStatusChanging={status} />);
    expect(screen.queryByRole('button')).toBeNull();
    act(() => vi.advanceTimersByTime(61_000));
    expect(displayedTime()).toBe('12:35');
    expect(status).not.toHaveBeenCalledWith('changing');
  });
});

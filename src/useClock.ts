import { useEffect, useRef, useState } from 'react';
import { startClockTimeline, type ClockFrame, type ClockStatus } from './timeline';

export function useReducedMotion() {
  const [reduced, setReduced] = useState(true);
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return reduced;
}

export function useClock(duration: number, animate: boolean, onStatusChanging?: (status: ClockStatus) => void) {
  const [frame, setFrame] = useState<ClockFrame | null>(null);
  const statusCallback = useRef(onStatusChanging);
  const status = useRef<ClockStatus | undefined>(undefined);
  useEffect(() => { statusCallback.current = onStatusChanging; }, [onStatusChanging]);
  useEffect(() => {
    const notify = (next: ClockStatus) => {
      if (status.current === next) return;
      status.current = next;
      statusCallback.current?.(next);
    };
    const timeline = startClockTimeline((next) => {
      setFrame(previous => previous
        && Math.floor(previous.now / 60_000) === Math.floor(next.now / 60_000)
        && previous.targetTime === next.targetTime && previous.random === next.random
        && previous.status === next.status ? previous : next);
      notify(next.status);
    }, { duration, animate });
    const visibility = () => {
      if (document.hidden) { timeline.pause(); notify('done'); }
      else timeline.resume();
    };
    const restore = () => { if (!document.hidden) timeline.refresh(); };
    if (document.hidden) timeline.pause();
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('pageshow', restore);
    return () => {
      timeline.stop();
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('pageshow', restore);
      notify('done');
    };
  }, [duration, animate]);
  return frame;
}

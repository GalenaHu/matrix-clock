export type ClockStatus = 'changing' | 'done';

export interface ClockFrame {
  now: number;
  targetTime: number;
  random: number | null;
  transitionSeconds: number;
  status: ClockStatus;
  nextUpdate: number;
}

const MINUTE = 60_000;

export function normalizeDuration(seconds: number): number {
  return Number.isFinite(seconds) ? Math.min(20, Math.max(0, seconds)) : 3;
}

/** Derive animation phases from wall time, so delayed timers cannot accumulate drift. */
export function getClockFrame(now: number, duration: number, animate: boolean, suppressUntil = 0): ClockFrame {
  const minute = Math.floor(now / MINUTE) * MINUTE;
  const nextMinute = minute + MINUTE;
  const phaseDuration = normalizeDuration(duration) * 1000;
  const animationStart = nextMinute - phaseDuration * 3;
  if (!animate || phaseDuration === 0 || now < suppressUntil || now < animationStart) {
    return {
      now, targetTime: minute, random: null, transitionSeconds: 0, status: 'done',
      nextUpdate: animate && phaseDuration > 0 && now >= suppressUntil ? animationStart : nextMinute,
    };
  }
  const phase = Math.min(2, Math.floor((now - animationStart) / phaseDuration));
  const nextUpdate = animationStart + (phase + 1) * phaseDuration;
  const seed = Math.sin(nextMinute / MINUTE * 12.9898 + phase * 78.233) * 43758.5453;
  return {
    now, targetTime: phase === 2 ? nextMinute : minute,
    random: phase === 2 ? null : seed - Math.floor(seed),
    transitionSeconds: Math.max(0, nextUpdate - now) / 1000, status: 'changing', nextUpdate,
  };
}

/** Own exactly one timer. Stop on unmount; refresh after restoring the page. */
export function startClockTimeline(
  emit: (frame: ClockFrame) => void,
  { duration = 3, animate = true }: { duration?: number; animate?: boolean } = {},
) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stopped = false;
  let paused = false;
  let suppressUntil = 0;
  let lastNow: number | undefined;
  const resetPhase = (now: number) => {
    const nextMinute = Math.floor(now / MINUTE) * MINUTE + MINUTE;
    suppressUntil = now >= nextMinute - normalizeDuration(duration) * 3000 ? nextMinute : 0;
  };
  const clear = () => {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
  };
  const tick = () => {
    clear();
    if (stopped || paused) return;
    const now = Date.now();
    if (lastNow !== undefined && (now < lastNow || now - lastNow > 5000)) resetPhase(now);
    lastNow = now;
    const frame = getClockFrame(now, duration, animate, suppressUntil);
    emit(frame);
    if (stopped || paused) return;
    // Check clock changes without re-rendering unchanged frames. Boundaries stay wall-time aligned.
    timer = setTimeout(tick, Math.max(1, Math.min(1000, frame.nextUpdate - Date.now())));
  };
  const refresh = () => {
    if (stopped || paused) return;
    // Mount/resume shows the current minute rather than replaying an old animation.
    resetPhase(Date.now());
    lastNow = undefined;
    tick();
  };
  refresh();
  return {
    refresh,
    pause() { paused = true; clear(); },
    resume() { if (stopped) return; paused = false; refresh(); },
    stop() { stopped = true; clear(); },
  };
}

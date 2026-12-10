import { useCallback, useState } from 'react';
import type { ClockStatus } from '../../timeline';
import { useClock, useReducedMotion } from '../../useClock';
import Layout from './Layout';
import getPinByTime, { getPinByRandom } from './shape';
import SingleClock from '../SingleClock';
import styles from './style.module.scss';

export interface MatrixClockProps {
  width: number;
  height: number;
  direction?: 'horizontal' | 'vertical';
  darkMode?: boolean;
  /** Seconds per phase, clamped to 0–20; three phases fit in a minute. */
  duration?: number;
  lightingAngle?: number;
  /** Extra degrees per distance unit, preserving home's spreading pattern. */
  randomSpread?: number;
  animate?: boolean;
  animateShadows?: boolean;
  showMotionControl?: boolean;
  onStatusChanging?: (status: ClockStatus) => void;
}

export default function MatrixClock({
  width, height, direction = 'vertical', darkMode = false, duration = 3,
  lightingAngle = 0, randomSpread = 0, animate = true, animateShadows = false,
  showMotionControl = true, onStatusChanging,
}: MatrixClockProps) {
  const [paused, setPaused] = useState(false);
  const reduced = useReducedMotion();
  const frame = useClock(duration, animate && !paused && !reduced, onStatusChanging);
  const time = frame ? new Date(frame.now) : null;
  const label = time?.toLocaleTimeString('zh-CN', {
    hour: '2-digit', minute: '2-digit', hour12: false,
  }) ?? '--:--';
  const renderItem = useCallback((
    pos: { x: number; y: number; part: number; partIndex: number }, diameter: number, key: string,
  ) => {
    const angles = frame?.random != null ? getPinByRandom(frame.random, pos, randomSpread)
      : getPinByTime(frame ? new Date(frame.targetTime) : undefined, pos);
    return <SingleClock key={key} {...angles} diameter={diameter} darkMode={darkMode}
      lightingAngle={lightingAngle} duration={frame?.transitionSeconds ?? 0} animateShadows={animateShadows} />;
  }, [frame, randomSpread, darkMode, lightingAngle, animateShadows]);
  return <div className={styles.clock} style={{ width, height }}>
    <time className={styles.accessibleTime} dateTime={time?.toISOString()}>{label}</time>
    <div aria-hidden="true">
      <Layout direction={direction} width={width} height={height} renderItem={renderItem} />
    </div>
    {showMotionControl && animate && !reduced && <button type="button"
      className={`${styles.motionControl}${darkMode ? ` ${styles.dark}` : ''}`}
      onClick={() => setPaused(value => !value)}>{paused ? '开启动画' : '暂停动画'}</button>}
  </div>;
}

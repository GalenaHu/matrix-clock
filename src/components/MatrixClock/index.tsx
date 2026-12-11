import { useCallback, useMemo } from 'react';
import type { ClockStatus } from '../../timeline';
import { useClock } from '../../useClock';
import { useContainerSize } from '../../useContainerSize';
import Layout, { type ClockPosition } from './Layout';
import getPinByTime, { getPinByRandom } from './shape';
import { getPropagationBatch, getRadialTransition, getAlignmentTransition, getTransitionPlan } from './transition';
import SingleClock from '../SingleClock';
import styles from './style.module.scss';

export interface MatrixClockProps {
  /** Omit to fill the parent, which must have a defined height. */
  width?: number;
  height?: number;
  direction?: 'horizontal' | 'vertical';
  darkMode?: boolean;
  /** Seconds per phase, clamped to 0–20; three phases fit in a minute. */
  duration?: number;
  lightingAngle?: number;
  /** Extra degrees per distance unit, preserving home's spreading pattern. */
  randomSpread?: number;
  animate?: boolean;
  animateShadows?: boolean;
  onStatusChanging?: (status: ClockStatus) => void;
}

export default function MatrixClock({
  width, height, direction, darkMode = false, duration = 3,
  lightingAngle = 0, randomSpread = 0, animate = true, animateShadows = false,
  onStatusChanging,
}: MatrixClockProps) {
  const container = useContainerSize(width, height);
  const resolvedDirection = direction ?? (container.width > container.height ? 'horizontal' : 'vertical');
  const frame = useClock(duration, animate, onStatusChanging);
  const random = frame?.random;
  const plan = useMemo(() => random != null ? getTransitionPlan(random) : null, [random]);
  const motion = useMemo(() => frame ? {
    key: frame.nextUpdate,
    startTime: performance.now() - (Date.now() - frame.now),
    align: plan?.kind === 'edge-align' || plan?.kind === 'diagonal-align',
  } : undefined, [frame, plan]);
  const time = frame ? new Date(frame.now) : null;
  const label = time?.toLocaleTimeString('zh-CN', {
    hour: '2-digit', minute: '2-digit', hour12: false,
  }) ?? '--:--';
  const renderItem = useCallback((
    pos: ClockPosition,
    diameter: number, key: string, maxRing: number,
  ) => {
    const aligning = plan?.kind === 'edge-align' || plan?.kind === 'diagonal-align';
    const angles = plan ? aligning ? { min: plan.angle, hour: plan.angle + 180 }
      : getPinByRandom(plan.pattern, pos, randomSpread, plan.kind === 'radial-line')
      : getPinByTime(frame ? new Date(frame.targetTime) : undefined, pos);
    const propagation = plan && aligning ? getPropagationBatch(plan, pos) : null;
    const transition = plan && frame ? propagation
      ? getAlignmentTransition(propagation.batch, propagation.maxBatch, frame.transitionSeconds)
      : getRadialTransition(pos.ring, maxRing, frame.transitionSeconds)
      : { duration: frame?.transitionSeconds ?? 0, delay: 0 };
    return <SingleClock key={key} {...angles} diameter={diameter} darkMode={darkMode}
      lightingAngle={lightingAngle} {...transition} animateShadows={animateShadows}
      motion={motion} />;
  }, [frame, plan, motion, randomSpread, darkMode, lightingAngle, animateShadows]);
  return <div ref={container.ref} className={styles.clock}
    style={{ width: width ?? '100%', height: height ?? '100%' }}>
    <time className={styles.accessibleTime} dateTime={time?.toISOString()}>{label}</time>
    <div aria-hidden="true">
      <Layout direction={resolvedDirection} width={container.width} height={container.height} renderItem={renderItem} />
    </div>
  </div>;
}

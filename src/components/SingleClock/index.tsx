import { useLayoutEffect, useRef, type CSSProperties } from 'react';
import getTheme, { getContainerShadow, getPinShadow } from '../../theme';
import { getAlignmentKeyframes, nearestAngle, readAngle } from './motion';
import styles from './style.module.scss';

export interface SingleClockProps {
  diameter?: number;
  min?: number;
  hour?: number;
  darkMode?: boolean;
  duration?: number;
  /** Seconds to wait before moving both hands. */
  delay?: number;
  /** A phase on the document timeline; align clockwise over the full duration. */
  motion?: { key: number; startTime: number; align: boolean };
  lightingAngle?: number;
  animateShadows?: boolean;
}

export default function SingleClock({
  diameter = 300, min = 0, hour = 0, darkMode = false,
  duration = 3, delay = 0, motion, lightingAngle = 0, animateShadows = false,
}: SingleClockProps) {
  const minuteHand = useRef<HTMLDivElement>(null);
  const hourHand = useRef<HTMLDivElement>(null);
  const previous = useRef({ min, hour, align: false });
  const sequences = useRef<Animation[]>([]);
  const motionKey = motion?.key;
  const startTime = motion?.startTime;
  const aligning = motion?.align ?? false;
  useLayoutEffect(() => {
    const old = sequences.current;
    sequences.current = [];
    if (motionKey !== undefined && duration > 0) {
      const hands = [minuteHand.current, hourHand.current];
      const targets = [min, hour];
      const prior = [previous.current.min, previous.current.hour];
      const starts = hands.map((hand, index) => hand && old[index] ? readAngle(hand, prior[index]) : prior[index]);
      hands.forEach((hand, index) => {
        if (!hand) return;
        const target = previous.current.align ? nearestAngle(targets[index], starts[index]) : targets[index];
        const keyframes = aligning ? getAlignmentKeyframes(starts[index], targets[index]) : [
          { transform: `rotate(${starts[index]}deg)` }, { transform: `rotate(${target}deg)` },
        ];
        const animation = hand.animate(keyframes, {
          id: `clock-${aligning ? 'align' : 'move'}-${motionKey}`,
          duration: duration * 1000, delay: Math.max(0, delay) * 1000, fill: 'both',
          // Alignment keyframes own the easing over the full movement duration.
          easing: aligning ? 'linear' : 'ease-in-out',
        });
        // All 192 hands share the phase epoch, including time spent rendering.
        if (startTime !== undefined) animation.startTime = startTime;
        sequences.current.push(animation);
      });
    }
    old.forEach(animation => animation.cancel());
    previous.current = { min, hour, align: aligning };
  }, [min, hour, duration, delay, motionKey, startTime, aligning]);
  useLayoutEffect(() => () => sequences.current.forEach(animation => animation.cancel()), []);
  const { pin } = getTheme(darkMode, lightingAngle);
  const pinWidth = diameter / 15;
  const pinHeight = diameter / 2 - pinWidth;
  const common: CSSProperties = {
    width: pinWidth, height: pinHeight, borderRadius: pinWidth, background: pin,
    transformOrigin: `${pinWidth / 2}px ${pinHeight - pinWidth / 2}px`,
    left: diameter / 2 - pinWidth / 2, top: diameter / 2 + pinWidth / 2 - pinHeight,
    transitionDuration: `${Math.max(0, duration)}s`, transitionTimingFunction: 'ease-in-out',
    transitionDelay: `${Math.max(0, delay)}s`,
    transitionProperty: motion ? animateShadows ? 'box-shadow' : 'none'
      : animateShadows ? 'transform, box-shadow' : 'transform',
  };
  return <div className={styles['single-clock']} style={{
    width: diameter, height: diameter, boxShadow: getContainerShadow(lightingAngle, diameter),
  }}>
    <div ref={minuteHand} className={styles.minute} style={{ ...common, transform: `rotate(${min}deg)`, boxShadow: getPinShadow(lightingAngle, min) }} />
    <div ref={hourHand} className={styles.hour} style={{ ...common, transform: `rotate(${hour}deg)`, boxShadow: getPinShadow(lightingAngle, hour) }} />
  </div>;
}

import type { CSSProperties } from 'react';
import getTheme, { getContainerShadow, getPinShadow } from '../../theme';
import styles from './style.module.scss';

export interface SingleClockProps {
  diameter?: number;
  min?: number;
  hour?: number;
  darkMode?: boolean;
  duration?: number;
  lightingAngle?: number;
  animateShadows?: boolean;
}

export default function SingleClock({
  diameter = 300, min = 0, hour = 0, darkMode = false,
  duration = 3, lightingAngle = 0, animateShadows = false,
}: SingleClockProps) {
  const { pin } = getTheme(darkMode, lightingAngle);
  const pinWidth = diameter / 15;
  const pinHeight = diameter / 2 - pinWidth;
  const common: CSSProperties = {
    width: pinWidth, height: pinHeight, borderRadius: pinWidth, background: pin,
    transformOrigin: `${pinWidth / 2}px ${pinHeight - pinWidth / 2}px`,
    left: diameter / 2 - pinWidth / 2, top: diameter / 2 + pinWidth / 2 - pinHeight,
    transitionDuration: `${Math.max(0, duration)}s`, transitionTimingFunction: 'ease-in-out',
    transitionProperty: animateShadows ? 'transform, box-shadow' : 'transform',
  };
  return <div className={styles['single-clock']} style={{
    width: diameter, height: diameter, boxShadow: getContainerShadow(lightingAngle, diameter),
  }}>
    <div className={styles.minute} style={{ ...common, transform: `rotate(${min}deg)`, boxShadow: getPinShadow(lightingAngle, min) }} />
    <div className={styles.hour} style={{ ...common, transform: `rotate(${hour}deg)`, boxShadow: getPinShadow(lightingAngle, hour) }} />
  </div>;
}

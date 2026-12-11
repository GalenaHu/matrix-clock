export function nearestAngle(target: number, reference: number): number {
  return target + Math.round((reference - target) / 360) * 360;
}

export function getAlignmentKeyframes(from: number, target: number): Keyframe[] {
  const forward = target + Math.ceil((from - target) / 360) * 360;
  const distance = forward - from;
  // Always align clockwise rather than taking a potentially reversed shortcut.
  // Matrix rounding must not turn an already aligned hand into a full extra lap.
  const aligned = distance < 0.0001 || distance > 359.9999 ? from : forward;
  return [
    { transform: `rotate(${from}deg)`, offset: 0, easing: 'ease-in-out' },
    { transform: `rotate(${aligned}deg)`, offset: 1 },
  ];
}

/** Recover the visible direction when a running sequence is replaced or resized. */
export function readAngle(element: HTMLElement, reference: number): number {
  const matrix = getComputedStyle(element).transform.match(/^matrix\(([^)]+)\)$/);
  if (!matrix) return reference;
  const [a, b] = matrix[1].split(',').map(Number);
  return nearestAngle(Math.atan2(b, a) * 180 / Math.PI, reference);
}


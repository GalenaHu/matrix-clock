export type TransitionKind = 'radial-line' | 'radial-symmetric' | 'edge-align' | 'diagonal-align';
export interface TransitionPlan {
  kind: TransitionKind;
  pattern: number;
  angle: number;
  /** Clockwise from top for edges, top-left for corners. */
  origin: number;
}

/** Independent deterministic channels keep angle/origin independent of the mode. */
export function getTransitionPlan(random: number): TransitionPlan {
  const sample = (channel: number) => {
    const value = Math.sin(random * 43758.5453 + channel * 78.233) * 43758.5453;
    return value - Math.floor(value);
  };
  const kinds: TransitionKind[] = ['radial-line', 'radial-symmetric', 'edge-align', 'diagonal-align'];
  return {
    kind: kinds[Math.min(3, Math.floor(random * 4))],
    pattern: sample(1), angle: sample(2) * 360, origin: Math.floor(sample(3) * 4),
  };
}

export function getPropagationBatch(
  plan: TransitionPlan,
  { row, column, rows, columns }: { row: number; column: number; rows: number; columns: number },
) {
  const fromBottom = rows - 1 - row;
  const fromRight = columns - 1 - column;
  if (plan.kind === 'edge-align') {
    return {
      batch: [row, fromRight, fromBottom, column][plan.origin],
      maxBatch: plan.origin % 2 === 0 ? rows - 1 : columns - 1,
    };
  }
  return {
    batch: [row + column, row + fromRight, fromBottom + fromRight, fromBottom + column][plan.origin],
    maxBatch: rows + columns - 2,
  };
}

export function getAlignmentTransition(batch: number, maxBatch: number, remainingSeconds: number) {
  const budget = remainingSeconds - Math.min(0.032, remainingSeconds / 10);
  // Preserve 100ms even for a 3s diagonal phase; compress only when motion is starved.
  const maxDelay = Math.min(maxBatch * 0.1, budget - Math.min(0.5, budget / 2));
  return {
    delay: maxBatch > 0 ? batch * maxDelay / maxBatch : 0,
    duration: budget - maxDelay,
  };
}

/** Reserve time for a circular wave without moving the phase's end boundary. */
export function getRadialTransition(ring: number, maxRing: number, remainingSeconds: number) {
  // Reserve up to two paint frames before the next target arrives, so the
  // outermost ring settles before the phase is replaced.
  const settleSeconds = Math.min(0.032, remainingSeconds / 10);
  const budget = remainingSeconds - settleSeconds;
  // Very short or late phases scale the wave down, leaving half the budget for motion.
  const stepMs = maxRing > 0 ? Math.min(100, budget * 1000 / (maxRing * 2)) : 0;
  return {
    delay: ring * stepMs / 1000,
    duration: budget - maxRing * stepMs / 1000,
  };
}

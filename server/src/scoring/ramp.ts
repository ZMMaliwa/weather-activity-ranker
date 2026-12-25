/**
 * Maps a value to 0-1: 0 at `worst`, 1 at `best`, a straight line in between.
 * `worst` may be larger than `best` when lower is better.
 */
export function ramp(value: number, worst: number, best: number): number {
  return Math.min(1, Math.max(0, (value - worst) / (best - worst)));
}

export const toScore = (fraction: number): number => Math.round(fraction * 100);

import { ramp, toScore } from "./ramp.ts";
import type { ActivityScorer } from "./types.ts";

export const surfing: ActivityScorer = {
  id: "SURFING",
  scoreDay({ waves, windMaxKmh, tempMaxC }) {
    if (!waves) return { score: null, reason: "No wave data for this location" };

    // Rideable size: builds from 0.3 m, best around 1.2-2.5 m, too big by 5 m.
    const size = Math.min(ramp(waves.heightM, 0.3, 1.2), ramp(waves.heightM, 5, 2.5));
    const period = ramp(waves.periodS, 4, 12);
    const calm = ramp(windMaxKmh, 50, 15);
    const warm = ramp(tempMaxC, 5, 22);

    const score = toScore(size * (0.4 * period + 0.4 * calm + 0.2 * warm));

    if (size < 0.4) {
      return { score, reason: waves.heightM < 1.2 ? "Waves too small" : "Waves dangerously big" };
    }
    if (calm < 0.4) return { score, reason: "Windy, so the waves will be messy" };
    if (period < 0.4) return { score, reason: "Short, weak swell" };
    return { score, reason: "Good wave size and clean conditions" };
  },
};

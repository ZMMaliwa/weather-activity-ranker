import { ramp, toScore } from "./ramp.ts";
import type { ActivityScorer } from "./types.ts";

export const skiing: ActivityScorer = {
  id: "SKIING",
  scoreDay({ snowDepthCm, snowfallCm, tempMaxC, windMaxKmh }) {
    if (snowDepthCm === null) return { score: null, reason: "No snow depth data right now" };
    const cover = ramp(snowDepthCm + snowfallCm, 0, 50);
    if (cover === 0) return { score: 0, reason: "No snow on the ground" };

    const fresh = ramp(snowfallCm, 0, 15);
    const cold = ramp(tempMaxC, 8, 0);
    const calm = ramp(windMaxKmh, 70, 25);

    // Cover and wind multiply: without snow, or with lifts shut, nothing else helps.
    const score = toScore(cover * calm * (0.6 + 0.2 * fresh + 0.2 * cold));

    if (calm < 0.4) return { score, reason: "Strong wind" };
    if (cover < 0.4) return { score, reason: "Thin snow cover" };
    if (cold < 0.4) return { score, reason: "Warm, so the snow will be soft" };
    return { score, reason: fresh > 0.3 ? "Good cover with fresh snow" : "Good snow cover" };
  },
};

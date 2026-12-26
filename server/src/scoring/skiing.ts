import { ramp, toScore } from "./ramp.ts";
import type { ActivityScorer } from "./types.ts";

export const skiing: ActivityScorer = {
  id: "SKIING",
  scoreDay({ snowDepthCm, snowfallCm, tempMaxC, windMaxKmh }) {
    if (snowDepthCm === null) return { score: null, reason: "No snow depth data right now", explanation: "We can't tell how much snow there is right now." };
    const cover = ramp(snowDepthCm + snowfallCm, 0, 50);
    if (cover === 0) return { score: 0, reason: "No snow on the ground", explanation: "There's no snow on the ground." };

    const fresh = ramp(snowfallCm, 0, 15);
    const cold = ramp(tempMaxC, 8, 0);
    const calm = ramp(windMaxKmh, 70, 25);

    // Cover and wind multiply: without snow, or with lifts shut, nothing else helps.
    const score = toScore(cover * calm * (0.6 + 0.2 * fresh + 0.2 * cold));

    if (calm < 0.4) return { score, reason: "Strong wind", explanation: "The wind will be too strong, and ski lifts may close." };
    if (cover < 0.4) return { score, reason: "Thin snow cover", explanation: "There won't be enough snow to ski well." };
    if (cold < 0.4) return { score, reason: "Warm, so the snow will be soft", explanation: "It will be warm, so the snow will be soft and wet." };
    return fresh > 0.3
      ? { score, reason: "Good cover with fresh snow", explanation: "There will be plenty of snow, and some of it is fresh." }
      : { score, reason: "Good snow cover", explanation: "There will be plenty of snow on the ground." };
  },
};

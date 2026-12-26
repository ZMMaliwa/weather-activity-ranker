import type { Rgb } from "./clouds.ts";
import type { Phase, SkyScene, Weather } from "./sky.ts";

/** Colours for every time of day and kind of weather, shared by the full sky and the location cards. */

export type Tone = "clear" | "overcast" | "fog" | "snow" | "wet" | "storm";

const TONE: Record<Weather, Tone> = {
  clear: "clear",
  partly: "clear",
  cloudy: "overcast",
  fog: "fog",
  snow: "snow",
  drizzle: "wet",
  rain: "wet",
  storm: "storm",
};

export interface Palette {
  /** Top, middle and bottom of the sky. */
  sky: [string, string, string];
  /** Lit and shaded sides of the clouds. */
  cloud: Rgb;
  shade: Rgb;
}

const PALETTES: Record<Phase, Record<Tone, Palette>> = {
  day: {
    clear: { sky: ["#1f62c4", "#3f8ae0", "#79b8f2"], cloud: [222, 232, 244], shade: [128, 156, 196] },
    overcast: { sky: ["#55697f", "#71869b", "#97a9b9"], cloud: [178, 190, 203], shade: [66, 82, 102] },
    fog: { sky: ["#717e8b", "#8f9aa5", "#b3bcc5"], cloud: [190, 198, 206], shade: [112, 122, 134] },
    snow: { sky: ["#687c94", "#8a9db2", "#b4c2d0"], cloud: [190, 200, 213], shade: [92, 108, 130] },
    wet: { sky: ["#3b4a5b", "#56677a", "#7b8c9d"], cloud: [132, 142, 156], shade: [52, 62, 76] },
    storm: { sky: ["#232b36", "#38424f", "#56606d"], cloud: [98, 106, 118], shade: [30, 36, 46] },
  },
  dawn: {
    clear: { sky: ["#3d5d9e", "#b98aa6", "#f6b27c"], cloud: [236, 196, 186], shade: [128, 104, 140] },
    overcast: { sky: ["#4d5a72", "#747c91", "#a39da4"], cloud: [176, 174, 188], shade: [70, 76, 98] },
    fog: { sky: ["#6f7686", "#a39ca2", "#d3c2b6"], cloud: [236, 226, 222], shade: [176, 166, 170] },
    snow: { sky: ["#69789a", "#a7a6b8", "#e1d4d0"], cloud: [240, 232, 232], shade: [176, 172, 190] },
    wet: { sky: ["#333c4f", "#555a6b", "#7d7782"], cloud: [118, 118, 132], shade: [48, 52, 66] },
    storm: { sky: ["#20252f", "#363944", "#54525b"], cloud: [90, 92, 104], shade: [48, 50, 60] },
  },
  dusk: {
    clear: { sky: ["#24336c", "#9a5a86", "#f28a52"], cloud: [232, 168, 152], shade: [96, 66, 112] },
    overcast: { sky: ["#3c4660", "#5f667d", "#8d8189"], cloud: [158, 152, 168], shade: [54, 60, 82] },
    fog: { sky: ["#5a6076", "#8e8592", "#c0a79c"], cloud: [226, 210, 206], shade: [156, 142, 150] },
    snow: { sky: ["#4f5c80", "#8f8aa3", "#cdb9b8"], cloud: [232, 220, 224], shade: [150, 144, 168] },
    wet: { sky: ["#272e40", "#474959", "#6b6470"], cloud: [104, 104, 118], shade: [40, 42, 56] },
    storm: { sky: ["#191d27", "#2d2f3a", "#47444e"], cloud: [82, 82, 96], shade: [42, 42, 54] },
  },
  night: {
    clear: { sky: ["#070e24", "#13224a", "#273a68"], cloud: [92, 106, 140], shade: [34, 46, 80] },
    overcast: { sky: ["#1a212d", "#262f3e", "#3a4558"], cloud: [98, 108, 128], shade: [30, 37, 50] },
    fog: { sky: ["#232a35", "#363e4b", "#525a67"], cloud: [120, 128, 140], shade: [78, 86, 98] },
    snow: { sky: ["#1f2a3e", "#34425a", "#56647c"], cloud: [126, 138, 158], shade: [46, 58, 80] },
    wet: { sky: ["#10151d", "#1c232e", "#2d3643"], cloud: [82, 91, 108], shade: [20, 25, 35] },
    storm: { sky: ["#090b10", "#14181f", "#232831"], cloud: [66, 73, 88], shade: [12, 15, 22] },
  },
};

export const toneOf = (weather: Weather): Tone => TONE[weather];

export const paletteFor = (scene: Pick<SkyScene, "phase" | "weather">): Palette =>
  PALETTES[scene.phase][TONE[scene.weather]];

export function skyGradient(scene: Pick<SkyScene, "phase" | "weather">): string {
  const [top, middle, bottom] = paletteFor(scene).sky;
  return `linear-gradient(180deg, ${top} 0%, ${middle} 52%, ${bottom} 100%)`;
}

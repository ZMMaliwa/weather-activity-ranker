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
  cloud: string;
  shade: string;
}

const PALETTES: Record<Phase, Record<Tone, Palette>> = {
  day: {
    clear: { sky: ["#1f62c4", "#3f8ae0", "#79b8f2"], cloud: "rgba(255,255,255,0.86)", shade: "rgba(214,226,240,0.85)" },
    overcast: { sky: ["#55708c", "#7590ab", "#a2b6c8"], cloud: "rgba(236,241,247,0.8)", shade: "rgba(166,180,198,0.8)" },
    fog: { sky: ["#717e8b", "#8f9aa5", "#b3bcc5"], cloud: "rgba(226,231,236,0.7)", shade: "rgba(176,185,195,0.7)" },
    snow: { sky: ["#687c94", "#8a9db2", "#b4c2d0"], cloud: "rgba(226,232,240,0.78)", shade: "rgba(168,180,196,0.78)" },
    wet: { sky: ["#3b4a5b", "#56677a", "#7b8c9d"], cloud: "rgba(132,142,156,0.9)", shade: "rgba(86,96,110,0.9)" },
    storm: { sky: ["#232b36", "#38424f", "#56606d"], cloud: "rgba(98,106,118,0.92)", shade: "rgba(52,58,68,0.92)" },
  },
  dawn: {
    clear: { sky: ["#3d5d9e", "#b98aa6", "#f6b27c"], cloud: "rgba(255,214,200,0.85)", shade: "rgba(190,150,170,0.8)" },
    overcast: { sky: ["#4f5a76", "#8f8393", "#c6a592"], cloud: "rgba(222,200,198,0.78)", shade: "rgba(140,128,146,0.78)" },
    fog: { sky: ["#6f7686", "#a39ca2", "#d3c2b6"], cloud: "rgba(236,226,222,0.75)", shade: "rgba(176,166,170,0.75)" },
    snow: { sky: ["#69789a", "#a7a6b8", "#e1d4d0"], cloud: "rgba(240,232,232,0.82)", shade: "rgba(176,172,190,0.8)" },
    wet: { sky: ["#333c4f", "#555a6b", "#7d7782"], cloud: "rgba(118,118,132,0.9)", shade: "rgba(76,78,92,0.9)" },
    storm: { sky: ["#20252f", "#363944", "#54525b"], cloud: "rgba(90,92,104,0.92)", shade: "rgba(48,50,60,0.92)" },
  },
  dusk: {
    clear: { sky: ["#24336c", "#9a5a86", "#f28a52"], cloud: "rgba(255,190,170,0.8)", shade: "rgba(150,100,140,0.8)" },
    overcast: { sky: ["#3c4562", "#7d6879", "#b18576"], cloud: "rgba(210,180,180,0.75)", shade: "rgba(120,104,124,0.78)" },
    fog: { sky: ["#5a6076", "#8e8592", "#c0a79c"], cloud: "rgba(226,210,206,0.72)", shade: "rgba(156,142,150,0.72)" },
    snow: { sky: ["#4f5c80", "#8f8aa3", "#cdb9b8"], cloud: "rgba(232,220,224,0.8)", shade: "rgba(150,144,168,0.8)" },
    wet: { sky: ["#272e40", "#474959", "#6b6470"], cloud: "rgba(104,104,118,0.9)", shade: "rgba(66,66,80,0.9)" },
    storm: { sky: ["#191d27", "#2d2f3a", "#47444e"], cloud: "rgba(82,82,96,0.92)", shade: "rgba(42,42,54,0.92)" },
  },
  night: {
    clear: { sky: ["#070e24", "#13224a", "#273a68"], cloud: "rgba(126,140,172,0.4)", shade: "rgba(70,84,118,0.4)" },
    overcast: { sky: ["#1a212d", "#262f3e", "#3a4558"], cloud: "rgba(92,102,122,0.65)", shade: "rgba(52,60,76,0.65)" },
    fog: { sky: ["#232a35", "#363e4b", "#525a67"], cloud: "rgba(120,128,140,0.55)", shade: "rgba(78,86,98,0.55)" },
    snow: { sky: ["#1f2a3e", "#34425a", "#56647c"], cloud: "rgba(130,142,162,0.6)", shade: "rgba(80,92,114,0.6)" },
    wet: { sky: ["#10151d", "#1c232e", "#2d3643"], cloud: "rgba(72,80,96,0.8)", shade: "rgba(36,42,54,0.8)" },
    storm: { sky: ["#090b10", "#14181f", "#232831"], cloud: "rgba(58,64,78,0.85)", shade: "rgba(26,30,38,0.85)" },
  },
};

export const toneOf = (weather: Weather): Tone => TONE[weather];

export const paletteFor = (scene: Pick<SkyScene, "phase" | "weather">): Palette =>
  PALETTES[scene.phase][TONE[scene.weather]];

export function skyGradient(scene: Pick<SkyScene, "phase" | "weather">): string {
  const [top, middle, bottom] = paletteFor(scene).sky;
  return `linear-gradient(180deg, ${top} 0%, ${middle} 52%, ${bottom} 100%)`;
}

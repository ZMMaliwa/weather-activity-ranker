import { useEffect, useMemo, type CSSProperties } from "react";
import type { Phase, SkyScene, Weather } from "../sky.ts";

/**
 * The look is modelled on the iPhone Weather app's backgrounds: deep, smooth
 * gradients, soft layered clouds drifting at different depths, rain in depth
 * with drops landing on the "glass", and out-of-focus snowflakes up close.
 */

type Tone = "clear" | "overcast" | "fog" | "snow" | "wet" | "storm";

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

interface Palette {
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

/**
 * One cumulus is a few overlapping soft circles: x, y and size as fractions of
 * the cloud's width. The lower puffs use the shaded colour, like the underside
 * of a real cloud.
 */
const PUFFS: { x: number; y: number; size: number; shaded: boolean }[] = [
  { x: 0.0, y: 0.32, size: 0.42, shaded: true },
  { x: 0.18, y: 0.08, size: 0.5, shaded: false },
  { x: 0.42, y: 0.0, size: 0.48, shaded: false },
  { x: 0.62, y: 0.16, size: 0.38, shaded: false },
  { x: 0.26, y: 0.34, size: 0.5, shaded: true },
  { x: 0.55, y: 0.36, size: 0.42, shaded: true },
];

/** Three depths: far clouds are small, faint and slow; near ones are big and quicker. */
const DEPTHS = [
  { scale: 0.6, top: [0, 22], duration: [190, 240], opacity: 0.65 },
  { scale: 0.95, top: [4, 32], duration: [130, 170], opacity: 0.85 },
  { scale: 1.45, top: [8, 42], duration: [85, 115], opacity: 1 },
] as const;

/** Small seeded generator, so drops and clouds stay put between renders. */
function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

const between = (random: () => number, min: number, max: number) => min + random() * (max - min);

export function SkyBackdrop({ scene }: { scene: SkyScene }) {
  const tone = TONE[scene.weather];
  const palette = PALETTES[scene.phase][tone];
  const [top, middle, bottom] = palette.sky;

  // The page can scroll past the fixed sky on phones, so match the edges to it.
  useEffect(() => {
    document.body.style.backgroundColor = top;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", top);
  }, [top]);

  const stars = useMemo(() => {
    const random = seeded(7);
    return Array.from({ length: 110 }, () => ({
      left: `${between(random, 0, 100)}%`,
      top: `${between(random, 0, 70)}%`,
      size: random() < 0.85 ? between(random, 0.8, 1.6) : between(random, 1.8, 2.6),
      twinkle: random() < 0.35,
      opacity: between(random, 0.35, 1),
      delay: `${between(random, -6, 0)}s`,
      duration: `${between(random, 3, 7)}s`,
    }));
  }, []);

  const clouds = useMemo(() => {
    const random = seeded(11 + scene.clouds);
    // Overcast skies need the clouds to cover more of the screen.
    const spread = tone === "clear" ? 1 : 1.35;
    return Array.from({ length: scene.clouds }, (_, i) => {
      const depth = DEPTHS[i % DEPTHS.length]!;
      const duration = between(random, depth.duration[0], depth.duration[1]);
      return {
        depth: i % DEPTHS.length,
        width: 380 * depth.scale * spread,
        top: `${between(random, depth.top[0], depth.top[1] * spread)}%`,
        opacity: depth.opacity,
        duration,
        // A negative delay starts each cloud part-way across instead of off-screen.
        delay: -between(random, 0, duration),
      };
    }).sort((a, b) => a.depth - b.depth);
  }, [scene.clouds, tone]);

  const rain = useMemo(() => {
    const { precipitation } = scene;
    if (precipitation === "none" || precipitation === "snow") return [];
    const drizzle = precipitation === "drizzle";
    const count = { drizzle: 70, rain: 140, storm: 190 }[precipitation];
    const random = seeded(23);
    return Array.from({ length: count }, () => {
      // About a third of the drops are close, so they're longer, brighter and faster.
      const near = random() < 0.33;
      return {
        near,
        left: `${between(random, -10, 110)}%`,
        height: (near ? between(random, 26, 40) : between(random, 10, 18)) * (drizzle ? 0.55 : 1),
        opacity: near ? between(random, 0.45, 0.75) : between(random, 0.18, 0.4),
        delay: `${-between(random, 0, 3)}s`,
        duration: `${(near ? between(random, 0.42, 0.6) : between(random, 0.75, 1.05)) * (drizzle ? 1.6 : 1)}s`,
      };
    });
  }, [scene]);

  const beads = useMemo(() => {
    if (rain.length === 0) return [];
    const random = seeded(41);
    const count = scene.precipitation === "drizzle" ? 10 : 18;
    return Array.from({ length: count }, () => ({
      left: `${between(random, 2, 98)}%`,
      top: `${between(random, 2, 92)}%`,
      size: between(random, 4, 13),
      delay: `${-between(random, 0, 14)}s`,
      duration: `${between(random, 8, 14)}s`,
    }));
  }, [rain.length, scene.precipitation]);

  const flakes = useMemo(() => {
    if (scene.precipitation !== "snow") return [];
    const random = seeded(31);
    return Array.from({ length: 110 }, () => {
      // Near flakes are big and out of focus, like the snow on the iPhone app.
      const near = random() < 0.2;
      return {
        near,
        left: `${between(random, 0, 100)}%`,
        size: near ? between(random, 7, 13) : between(random, 2, 4.5),
        opacity: near ? between(random, 0.45, 0.7) : between(random, 0.6, 0.95),
        delay: `${-between(random, 0, 16)}s`,
        duration: `${near ? between(random, 6, 9) : between(random, 11, 18)}s`,
      };
    });
  }, [scene.precipitation]);

  const style = {
    background: `linear-gradient(180deg, ${top} 0%, ${middle} 52%, ${bottom} 100%)`,
    "--cloud": palette.cloud,
    "--shade": palette.shade,
  } as CSSProperties;

  const twilight = scene.phase === "dawn" || scene.phase === "dusk";

  return (
    <div
      className={`sky phase-${scene.phase} tone-${tone}`}
      style={style}
      aria-hidden="true"
      data-testid="sky"
      data-phase={scene.phase}
      data-weather={scene.weather}
    >
      {twilight && <span className={`horizon-glow ${tone === "clear" ? "" : "horizon-glow-dim"}`} />}

      {scene.stars &&
        stars.map((star, i) => (
          <span
            key={i}
            className={`star ${star.twinkle ? "star-twinkle" : ""}`}
            style={{
              left: star.left,
              top: star.top,
              width: star.size,
              height: star.size,
              opacity: star.opacity,
              animationDelay: star.delay,
              animationDuration: star.duration,
            }}
          />
        ))}

      {scene.sun && (
        <span className={`sun ${twilight ? "sun-low" : ""}`}>
          <span className="sun-rays" />
        </span>
      )}
      {scene.moon && <span className="moon" />}

      {clouds.map((cloud, i) => (
        <div
          key={i}
          className={`cloud cloud-depth-${cloud.depth}`}
          style={{
            top: cloud.top,
            width: cloud.width,
            height: cloud.width * 0.6,
            opacity: cloud.opacity,
            animationDuration: `${cloud.duration}s`,
            animationDelay: `${cloud.delay}s`,
          }}
        >
          {PUFFS.map((puff, j) => (
            <span
              key={j}
              className={`puff ${puff.shaded ? "puff-shaded" : ""}`}
              style={{
                left: `${puff.x * 100}%`,
                top: `${puff.y * 100}%`,
                width: `${puff.size * 100}%`,
                aspectRatio: "1",
              }}
            />
          ))}
        </div>
      ))}

      {scene.weather === "fog" && (
        <>
          <span className="fog fog-1" />
          <span className="fog fog-2" />
          <span className="fog fog-3" />
          <span className="fog-veil" />
        </>
      )}

      {rain.length > 0 && (
        <div className={`rain ${scene.precipitation === "storm" ? "rain-slanted" : ""}`}>
          {rain.map((drop, i) => (
            <span
              key={i}
              className={`drop ${drop.near ? "drop-near" : ""}`}
              style={{
                left: drop.left,
                height: drop.height,
                opacity: drop.opacity,
                animationDelay: drop.delay,
                animationDuration: drop.duration,
              }}
            />
          ))}
        </div>
      )}

      {beads.map((bead, i) => (
        <span
          key={i}
          className="bead"
          style={{
            left: bead.left,
            top: bead.top,
            width: bead.size,
            height: bead.size * 1.1,
            animationDelay: bead.delay,
            animationDuration: bead.duration,
          }}
        />
      ))}

      {flakes.map((flake, i) => (
        <span
          key={i}
          className={`flake ${flake.near ? "flake-near" : ""}`}
          style={{
            left: flake.left,
            width: flake.size,
            height: flake.size,
            opacity: flake.opacity,
            animationDelay: flake.delay,
            animationDuration: flake.duration,
          }}
        />
      ))}

      {scene.lightning && <span className="lightning" />}
    </div>
  );
}

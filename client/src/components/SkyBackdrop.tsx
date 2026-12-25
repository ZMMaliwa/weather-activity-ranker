import { useEffect, useMemo, type CSSProperties } from "react";
import type { SkyScene } from "../sky.ts";
import { paletteFor, toneOf } from "../skyPalette.ts";

/**
 * The look is modelled on the iPhone Weather app's backgrounds: deep, smooth
 * gradients, soft layered clouds drifting at different depths, rain in depth
 * with drops landing on the "glass", and out-of-focus snowflakes up close.
 */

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

/**
 * Three depths: far clouds are small and faint, near ones big and solid. They
 * stay where they are and only sway a little, nearer ones a little more.
 */
const DEPTHS = [
  { scale: 0.6, top: [0, 22], duration: [26, 34], opacity: 0.65 },
  { scale: 0.95, top: [4, 32], duration: [20, 26], opacity: 0.85 },
  { scale: 1.45, top: [8, 42], duration: [15, 20], opacity: 1 },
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
  const tone = toneOf(scene.weather);
  const palette = paletteFor(scene);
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
        // Spread evenly across the width, with a little jitter, so none sits alone.
        left: `${((i + between(random, 0.1, 0.9)) / scene.clouds) * 115 - 30}%`,
        top: `${between(random, depth.top[0], depth.top[1] * spread)}%`,
        opacity: depth.opacity,
        duration,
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
            left: cloud.left,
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

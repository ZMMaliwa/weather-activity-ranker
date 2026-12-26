import { useEffect, useMemo } from "react";
import type { SkyScene } from "../sky.ts";
import { paletteFor, toneOf } from "../skyPalette.ts";
import { Clouds } from "./Clouds.tsx";

/**
 * The look is modelled on the iPhone Weather app's backgrounds: deep, smooth
 * gradients, layered clouds drifting at different speeds, rain in depth
 * with drops landing on the "glass", and out-of-focus snowflakes up close.
 */

/** Small seeded generator, so drops and stars stay put between renders. */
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
  };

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

      <Clouds coverage={scene.cloudCover} lit={palette.cloud} shade={palette.shade} />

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

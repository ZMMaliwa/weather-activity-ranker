import { useEffect, useMemo, type CSSProperties } from "react";
import type { Phase, SkyScene, Weather } from "../sky.ts";

type Tone = "clear" | "overcast" | "wet";

const TONE: Record<Weather, Tone> = {
  clear: "clear",
  partly: "clear",
  cloudy: "overcast",
  fog: "overcast",
  snow: "overcast",
  drizzle: "wet",
  rain: "wet",
  storm: "wet",
};

/** Top, middle and bottom colours of the sky for each time of day and kind of weather. */
const GRADIENTS: Record<Phase, Record<Tone, [string, string, string]>> = {
  day: {
    clear: ["#2b7bd6", "#4f9be6", "#86c0f0"],
    overcast: ["#5f7387", "#7d8fa1", "#a3b1bf"],
    wet: ["#34465a", "#4c5e72", "#6b7d90"],
  },
  dawn: {
    clear: ["#3a4f8f", "#b9798f", "#f4b27a"],
    overcast: ["#4b5468", "#857a86", "#b79c8f"],
    wet: ["#30394b", "#535767", "#7b7580"],
  },
  dusk: {
    clear: ["#2a3570", "#a35b7e", "#f0965c"],
    overcast: ["#3f4660", "#7a6879", "#a88478"],
    wet: ["#262d3e", "#48485a", "#6c6270"],
  },
  night: {
    clear: ["#050b1f", "#0f1d40", "#22335e"],
    overcast: ["#121823", "#1f2635", "#323b4f"],
    wet: ["#0b0f17", "#161c27", "#252d3b"],
  },
};

const CLOUD_PATH = "M48 100h150a42 42 0 0 0 4-84 62 62 0 0 0-118-6A46 46 0 0 0 48 100z";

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
  const [top, middle, bottom] = GRADIENTS[scene.phase][TONE[scene.weather]];

  // The page can scroll past the fixed sky on phones, so match the edges to it.
  useEffect(() => {
    document.body.style.backgroundColor = top;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", top);
  }, [top]);

  const stars = useMemo(() => {
    const random = seeded(7);
    return Array.from({ length: 70 }, () => ({
      left: `${between(random, 0, 100)}%`,
      top: `${between(random, 0, 65)}%`,
      size: between(random, 1, 2.6),
      delay: `${between(random, -4, 0)}s`,
      duration: `${between(random, 2.5, 5)}s`,
    }));
  }, []);

  const clouds = useMemo(() => {
    const random = seeded(11 + scene.clouds);
    return Array.from({ length: scene.clouds }, (_, i) => ({
      top: `${between(random, -4, 38) + (i % 2) * 6}%`,
      width: between(random, 220, 420),
      opacity: between(random, 0.55, 0.95),
      duration: between(random, 70, 140),
      // A negative delay starts each cloud part-way across instead of off-screen.
      delay: -between(random, 0, 140),
    }));
  }, [scene.clouds]);

  const drops = useMemo(() => {
    const { precipitation } = scene;
    if (precipitation === "none" || precipitation === "snow") return [];
    const count = { drizzle: 45, rain: 100, storm: 150 }[precipitation];
    const random = seeded(23);
    return Array.from({ length: count }, () => ({
      left: `${between(random, -10, 110)}%`,
      height: precipitation === "drizzle" ? between(random, 8, 12) : between(random, 14, 26),
      delay: `${-between(random, 0, 2)}s`,
      duration: `${precipitation === "drizzle" ? between(random, 1.1, 1.6) : between(random, 0.5, 0.85)}s`,
      opacity: between(random, 0.35, 0.8),
    }));
  }, [scene]);

  const flakes = useMemo(() => {
    if (scene.precipitation !== "snow") return [];
    const random = seeded(31);
    return Array.from({ length: 70 }, () => ({
      left: `${between(random, 0, 100)}%`,
      size: between(random, 3, 7),
      delay: `${-between(random, 0, 12)}s`,
      duration: `${between(random, 7, 13)}s`,
      opacity: between(random, 0.5, 0.95),
    }));
  }, [scene.precipitation]);

  return (
    <div
      className={`sky phase-${scene.phase} weather-${scene.weather}`}
      style={{ background: `linear-gradient(180deg, ${top} 0%, ${middle} 55%, ${bottom} 100%)` }}
      aria-hidden="true"
      data-testid="sky"
      data-phase={scene.phase}
      data-weather={scene.weather}
    >
      {scene.stars &&
        stars.map((star, i) => (
          <span
            key={i}
            className="star"
            style={{
              left: star.left,
              top: star.top,
              width: star.size,
              height: star.size,
              animationDelay: star.delay,
              animationDuration: star.duration,
            }}
          />
        ))}

      {scene.sun && <span className={`sun ${scene.phase !== "day" ? "sun-low" : ""}`} />}
      {scene.moon && <span className="moon" />}

      {clouds.map((cloud, i) => (
        <svg
          key={i}
          className={`cloud ${scene.darkClouds ? "cloud-dark" : ""}`}
          viewBox="0 0 250 110"
          width={cloud.width}
          style={
            {
              top: cloud.top,
              opacity: cloud.opacity,
              animationDuration: `${cloud.duration}s`,
              animationDelay: `${cloud.delay}s`,
            } as CSSProperties
          }
        >
          <path d={CLOUD_PATH} />
        </svg>
      ))}

      {scene.weather === "fog" && (
        <>
          <span className="fog fog-1" />
          <span className="fog fog-2" />
          <span className="fog fog-3" />
        </>
      )}

      {drops.length > 0 && (
        <div className={`rain ${scene.precipitation === "storm" ? "rain-slanted" : ""}`}>
          {drops.map((drop, i) => (
            <span
              key={i}
              className="drop"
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

      {flakes.map((flake, i) => (
        <span
          key={i}
          className="flake"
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

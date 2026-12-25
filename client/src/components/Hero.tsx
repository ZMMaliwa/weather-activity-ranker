import { useEffect, useRef, useState } from "react";
import type { Place } from "../api/place.ts";
import { weekVerdict } from "../details.ts";
import { conditionLabel } from "../format.ts";
import { useUnits } from "../state/units.tsx";
import { Glyph } from "./Icons.tsx";

export function clock(minutes: number): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
}

/**
 * The big centred reading at the top. Once it scrolls away, a compact version
 * stays pinned at the top, as on the phone.
 */
export function Hero({ place, localMinutes }: { place: Place; localMinutes: number | null }) {
  const { current, location } = place;
  const today = place.daily[0];
  const { degrees } = useUnits();
  const ref = useRef<HTMLElement>(null);
  const [compact, setCompact] = useState(false);

  useEffect(() => {
    const hero = ref.current;
    if (!hero || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => setCompact(!entry?.isIntersecting), {
      rootMargin: "-90px 0px 0px 0px",
      threshold: 0.35,
    });
    observer.observe(hero);
    return () => observer.disconnect();
  }, []);

  const condition = conditionLabel(current.condition, current.isDay);
  const verdict = weekVerdict(place.activities);

  return (
    <>
      <div className={`compact-hero ${compact ? "visible" : ""}`} aria-hidden="true">
        <span className="compact-name">{location.name}</span>
        <span>
          {degrees(current.temperatureC)} | {condition}
        </span>
      </div>
      <section ref={ref} className="hero" aria-label="Current conditions">
        <p className="hero-kicker">
          {[location.region, location.country].filter(Boolean).join(", ")}
          {localMinutes !== null && <> · {clock(localMinutes)}</>}
        </p>
        <h1 className="hero-name">{location.name}</h1>
        <p className="hero-temp">{degrees(current.temperatureC)}</p>
        <p className="hero-condition">{condition}</p>
        {today && (
          // The 15-minute live reading can fall outside the hourly-based daily range,
          // so stretch today's range to include it rather than show 24° with H:23°.
          <p className="hero-range">
            H:{degrees(Math.max(today.tempMaxC, current.temperatureC))} L:
            {degrees(Math.min(today.tempMinC, current.temperatureC))}
          </p>
        )}
        {verdict && (
          <a className="hero-verdict" href="#week">
            <Glyph name="star" size={14} />
            {verdict}
          </a>
        )}
      </section>
    </>
  );
}

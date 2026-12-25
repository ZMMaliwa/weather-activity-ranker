import { clockTime } from "../format.ts";
import { minutesOfDay } from "../sky.ts";

const WIDTH = 300;
const HEIGHT = 140;
const RADIUS = 118;
const CX = WIDTH / 2;
const HORIZON = 128;

function duration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return h > 0 ? `${h} h ${m} min` : `${m} min`;
}

interface Props {
  sunrise: string;
  sunset: string;
  /** Tomorrow's sunrise, for the "after sunset" message. */
  nextSunrise: string | null;
  /** The place's local time in minutes after midnight. */
  now: number;
}

/** The sun's path from sunrise to sunset as a half circle, with where it is now. */
export function SunArc({ sunrise, sunset, nextSunrise, now }: Props) {
  const rise = minutesOfDay(sunrise);
  const set = minutesOfDay(sunset);
  const progress = Math.min(1, Math.max(0, (now - rise) / (set - rise)));
  const sunUp = now >= rise && now <= set;

  const angle = Math.PI * (1 - progress);
  const sunX = CX + RADIUS * Math.cos(angle);
  const sunY = HORIZON - RADIUS * Math.sin(angle);
  const start = `${CX - RADIUS},${HORIZON}`;
  const end = `${CX + RADIUS},${HORIZON}`;

  const headline = sunUp
    ? `Sunset in ${duration(set - now)}`
    : now < rise
      ? `Sunrise in ${duration(rise - now)}`
      : nextSunrise
        ? `Sunrise tomorrow at ${clockTime(nextSunrise)}`
        : "The sun has set";

  return (
    <section className="card sun-arc" aria-labelledby="sun-title">
      <h2 id="sun-title" className="card-title">
        {headline}
      </h2>
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="sun-arc-graphic" aria-hidden="true">
        <defs>
          <linearGradient id="sun-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#ffd36e" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#ffd36e" stopOpacity="0.05" />
          </linearGradient>
        </defs>
        <path d={`M${start} A${RADIUS},${RADIUS} 0 0 1 ${end}`} className="sun-arc-track" />
        {progress > 0 && (
          <>
            <path
              d={`M${start} A${RADIUS},${RADIUS} 0 0 1 ${sunX},${sunY} L${sunX},${HORIZON} Z`}
              fill="url(#sun-fill)"
            />
            <path d={`M${start} A${RADIUS},${RADIUS} 0 0 1 ${sunX},${sunY}`} className="sun-arc-done" />
          </>
        )}
        <line x1={0} x2={WIDTH} y1={HORIZON} y2={HORIZON} className="sun-arc-horizon" />
        {sunUp && (
          <g>
            <circle cx={sunX} cy={sunY} r={13} className="sun-arc-glow" />
            <circle cx={sunX} cy={sunY} r={7.5} className="sun-arc-sun" />
          </g>
        )}
      </svg>
      <div className="sun-arc-times">
        <span>
          <span className="muted">Sunrise</span>
          <strong>{clockTime(sunrise)}</strong>
        </span>
        <span>
          <span className="muted">Sunset</span>
          <strong>{clockTime(sunset)}</strong>
        </span>
      </div>
    </section>
  );
}

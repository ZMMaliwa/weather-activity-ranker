import type { ReactNode } from "react";
import type { Place } from "../api/place.ts";
import {
  compassPoint,
  feelsLikeNote,
  precipitationNote,
  pressureNote,
  uvNote,
  visibilityNote,
  windNote,
} from "../details.ts";
import { clockTime, degrees, uvLevel } from "../format.ts";
import { hasSunriseAndSunset, minutesOfDay } from "../sky.ts";
import { Card } from "./Card.tsx";
import type { GlyphName } from "./Icons.tsx";

interface TileProps {
  title: string;
  icon: GlyphName;
  value: ReactNode;
  label?: string;
  note?: string;
  className?: string;
  children?: ReactNode;
}

/** A square detail tile: a big value, an optional graphic and a sentence at the bottom. */
function Tile({ title, icon, value, label, note, className = "", children }: TileProps) {
  return (
    <Card title={title} icon={icon} className={`tile ${className}`}>
      <p className="tile-value">{value}</p>
      {label && <p className="tile-label">{label}</p>}
      {children}
      {note && <p className="tile-note">{note}</p>}
    </Card>
  );
}

export function UvTile({ place }: { place: Place }) {
  const uv = place.current.uvIndex ?? place.hourly[0]?.uvIndex ?? place.daily[0]?.uvIndexMax;
  if (uv == null) return null;
  return (
    <Tile title="UV index" icon="sun" value={Math.round(uv)} label={uvLevel(uv)} note={uvNote(place.hourly)}>
      <span className="scale scale-uv" aria-hidden="true">
        <span className="scale-dot" style={{ left: `${Math.min(uv / 11, 1) * 100}%` }} />
      </span>
    </Tile>
  );
}

/** The sun's path over the whole day as a wave, with the horizon and where the sun is now. */
function SunCurve({ rise, set, now }: { rise: number; set: number; now: number }) {
  const [width, height, horizon] = [160, 64, 38];
  const noon = (rise + set) / 2;
  const level = Math.cos((Math.PI * (set - rise)) / 1440);
  const scale = Math.min((horizon - 6) / (1 - level), (height - 4 - horizon) / (1 + level));
  const y = (t: number) => horizon - scale * (Math.cos((2 * Math.PI * (t - noon)) / 1440) - level);
  const x = (t: number) => (t / 1440) * width;
  const path = Array.from({ length: 49 }, (_, i) => {
    const t = (i / 48) * 1440;
    return `${i === 0 ? "M" : "L"}${x(t).toFixed(1)},${y(t).toFixed(1)}`;
  }).join(" ");

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="sun-curve" aria-hidden="true">
      <defs>
        <clipPath id="above-horizon">
          <rect x={0} y={0} width={width} height={horizon} />
        </clipPath>
      </defs>
      <path d={path} className="sun-curve-night" />
      <path d={path} className="sun-curve-day" clipPath="url(#above-horizon)" />
      <line x1={0} x2={width} y1={horizon} y2={horizon} className="sun-curve-horizon" />
      <circle cx={x(now)} cy={y(now)} r={5} className={now >= rise && now <= set ? "sun-curve-sun" : "sun-curve-moon"} />
    </svg>
  );
}

export function SunTile({ place, now }: { place: Place; now: number }) {
  const today = place.daily[0];
  if (!today || !hasSunriseAndSunset(today.sunrise, today.sunset)) return null;
  const sunrise = today.sunrise!;
  const sunset = today.sunset!;
  const rise = minutesOfDay(sunrise);
  const set = minutesOfDay(sunset);

  // Show whichever comes next, as the phone does.
  const next =
    now < rise
      ? { title: "Sunrise", time: sunrise, note: `Sunset: ${clockTime(sunset)}` }
      : now <= set
        ? { title: "Sunset", time: sunset, note: `Sunrise: ${clockTime(sunrise)}` }
        : {
            title: "Sunrise",
            time: place.daily[1]?.sunrise ?? sunrise,
            note: `Sunset: ${clockTime(sunset)}`,
          };

  return (
    <Tile title={next.title} icon={next.title === "Sunset" ? "sunset" : "sunrise"} value={clockTime(next.time)} note={next.note}>
      <SunCurve rise={rise} set={set} now={now} />
    </Tile>
  );
}

function Compass({ directionDeg, speedKmh }: { directionDeg: number | null; speedKmh: number }) {
  const ticks = Array.from({ length: 72 }, (_, i) => i * 5);
  return (
    <svg viewBox="0 0 120 120" className="compass" aria-hidden="true">
      {ticks.map((deg) => (
        <line
          key={deg}
          x1={60}
          y1={6}
          x2={60}
          y2={deg % 30 === 0 ? 13 : 10}
          transform={`rotate(${deg} 60 60)`}
          className={deg % 90 === 0 ? "compass-tick major" : "compass-tick"}
        />
      ))}
      {(["N", "E", "S", "W"] as const).map((point, i) => (
        <text
          key={point}
          x={60 + 40 * Math.sin((i * Math.PI) / 2)}
          y={60 - 40 * Math.cos((i * Math.PI) / 2) + 4}
          className="compass-point"
        >
          {point}
        </text>
      ))}
      {directionDeg !== null && (
        // Wind direction says where it comes from, so the arrow points the other way.
        <g transform={`rotate(${directionDeg + 180} 60 60)`} className="compass-arrow">
          <line x1={60} y1={100} x2={60} y2={24} />
          <path d="M60 16l6 11h-12z" />
          <circle cx={60} cy={100} r={3.5} />
        </g>
      )}
      <circle cx={60} cy={60} r={21} className="compass-hub" />
      <text x={60} y={60} className="compass-speed">
        {Math.round(speedKmh)}
      </text>
      <text x={60} y={73} className="compass-unit">
        km/h
      </text>
    </svg>
  );
}

export function WindTile({ place }: { place: Place }) {
  const { windKmh, windDirectionDeg } = place.current;
  // Wind and gusts can come from different sources; gusts are never below the wind itself.
  const windGustKmh = place.current.windGustKmh == null ? null : Math.max(place.current.windGustKmh, windKmh);
  return (
    <Card title="Wind" icon="wind" className="tile area-wind">
      <div className="wind">
        <dl className="wind-facts">
          <div>
            <dt>Wind</dt>
            <dd>{Math.round(windKmh)} km/h</dd>
          </div>
          {windGustKmh != null && (
            <div>
              <dt>Gusts</dt>
              <dd>{Math.round(windGustKmh)} km/h</dd>
            </div>
          )}
          {windDirectionDeg != null && (
            <div>
              <dt>Direction</dt>
              <dd>
                {Math.round(windDirectionDeg)}° {compassPoint(windDirectionDeg)}
              </dd>
            </div>
          )}
          <p className="tile-note">{windNote(windKmh)}</p>
        </dl>
        <Compass directionDeg={windDirectionDeg} speedKmh={windKmh} />
      </div>
    </Card>
  );
}

export function PrecipitationTile({ place }: { place: Place }) {
  const today = place.daily[0];
  if (!today) return null;
  return (
    <Tile
      title="Precipitation"
      icon="drop"
      value={`${Math.round(today.precipitationMm)} mm`}
      label="Today"
      note={precipitationNote(place.daily)}
    />
  );
}

export function FeelsLikeTile({ place }: { place: Place }) {
  const { temperatureC, feelsLikeC } = place.current;
  return (
    <Tile
      title="Feels like"
      icon="thermometer"
      value={degrees(feelsLikeC)}
      note={feelsLikeNote(temperatureC, feelsLikeC)}
    />
  );
}

export function HumidityTile({ place }: { place: Place }) {
  const { humidity, dewPointC } = place.current;
  return (
    <Tile
      title="Humidity"
      icon="humidity"
      value={`${Math.round(humidity)}%`}
      note={dewPointC != null ? `The dew point is ${degrees(dewPointC)} right now.` : undefined}
    />
  );
}

export function VisibilityTile({ place }: { place: Place }) {
  const km = place.current.visibilityKm;
  if (km == null) return null;
  return (
    <Tile
      title="Visibility"
      icon="eye"
      value={`${km >= 10 ? Math.round(km) : km.toFixed(1)} km`}
      note={visibilityNote(km)}
    />
  );
}

export function PressureTile({ place }: { place: Place }) {
  const hpa = place.current.pressureHpa;
  if (hpa == null) return null;
  // A 270° gauge from 970 to 1050 hPa, which covers nearly all weather.
  const fraction = Math.min(Math.max((hpa - 970) / 80, 0), 1);
  const angle = -135 + fraction * 270;
  const arc = (from: number, to: number) => {
    const point = (deg: number) => {
      const rad = ((deg - 90) * Math.PI) / 180;
      return `${(50 + 38 * Math.cos(rad)).toFixed(2)},${(50 + 38 * Math.sin(rad)).toFixed(2)}`;
    };
    return `M${point(from)} A38,38 0 ${to - from > 180 ? 1 : 0} 1 ${point(to)}`;
  };
  return (
    <Card title="Pressure" icon="gauge" className="tile">
      <svg viewBox="0 0 100 92" className="gauge" aria-hidden="true">
        <path d={arc(-135, 135)} className="gauge-track" />
        <path d={arc(-135, angle)} className="gauge-fill" />
        <line x1={50} y1={8} x2={50} y2={20} transform={`rotate(${angle} 50 50)`} className="gauge-needle" />
        <text x={50} y={52} className="gauge-value">
          {Math.round(hpa)}
        </text>
        <text x={50} y={65} className="gauge-unit">
          hPa
        </text>
      </svg>
      <p className="tile-note">{pressureNote(hpa)}</p>
    </Card>
  );
}

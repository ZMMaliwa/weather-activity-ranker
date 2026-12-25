import type React from "react";
import type { Activity, Condition } from "../api/place.ts";
import { conditionLabel } from "../format.ts";

const CLOUD = "M19 44h27a10 10 0 0 0 .6-20A14 14 0 0 0 19.6 21 11.5 11.5 0 0 0 19 44z";
const SUN = "#ffc93c";
const MOON = "#f3e4a6";

function Sun({ x = 32, y = 32, r = 11 }) {
  const rays = Array.from({ length: 8 }, (_, i) => {
    const angle = (i * Math.PI) / 4;
    const [inner, outer] = [r + 4, r + 9];
    return (
      <line
        key={i}
        x1={x + inner * Math.cos(angle)}
        y1={y + inner * Math.sin(angle)}
        x2={x + outer * Math.cos(angle)}
        y2={y + outer * Math.sin(angle)}
      />
    );
  });
  return (
    <g>
      <g stroke={SUN} strokeWidth={3} strokeLinecap="round">
        {rays}
      </g>
      <circle cx={x} cy={y} r={r} fill={SUN} />
    </g>
  );
}

function Moon({ x = 32, y = 32, r = 14 }) {
  // A crescent: a full disc with a smaller offset disc cut out of it.
  return (
    <path
      fill={MOON}
      d={`M${x + r * 0.3} ${y - r} a${r} ${r} 0 1 0 ${r * 0.7} ${r * 1.55} a${r * 0.85} ${r * 0.85} 0 0 1 -${r * 0.7} -${r * 1.55}z`}
    />
  );
}

function Cloud({ dark = false, dy = 0 }: { dark?: boolean; dy?: number }) {
  return <path d={CLOUD} transform={`translate(0 ${dy})`} fill={dark ? "#b7c3d0" : "#f4f7fb"} />;
}

const Drops = ({ dots = false }: { dots?: boolean }) => (
  <g stroke="#4fb0f5" strokeWidth={3.2} strokeLinecap="round">
    {[22, 32, 42].map((x) =>
      dots ? <circle key={x} cx={x} cy={52} r={2.8} fill="#4fb0f5" stroke="none" /> : <line key={x} x1={x + 2} y1={46} x2={x - 2} y2={56} />,
    )}
  </g>
);

const Flakes = () => (
  <g fill="#ffffff">
    {[22, 32, 42].map((x, i) => (
      <circle key={x} cx={x} cy={i === 1 ? 56 : 51} r={2.6} />
    ))}
  </g>
);

const Bolt = () => <path d="M33 40l-7 11h6l-3 10 10-14h-6l4-7z" fill={SUN} />;

const Fog = () => (
  <g stroke="#e8edf3" strokeWidth={3.5} strokeLinecap="round">
    <line x1={12} y1={30} x2={52} y2={30} />
    <line x1={16} y1={39} x2={48} y2={39} />
    <line x1={12} y1={48} x2={44} y2={48} />
  </g>
);

function conditionArt(condition: Condition, isDay: boolean) {
  const sky = isDay ? <Sun x={24} y={22} r={8} /> : <Moon x={22} y={20} r={10} />;
  switch (condition) {
    case "CLEAR":
      return isDay ? <Sun /> : <Moon />;
    case "PARTLY_CLOUDY":
      return (
        <>
          {sky}
          <Cloud dy={4} />
        </>
      );
    case "CLOUDY":
      return <Cloud dy={2} />;
    case "FOG":
      return <Fog />;
    case "DRIZZLE":
      return (
        <>
          <Cloud dy={-4} />
          <Drops dots />
        </>
      );
    case "RAIN":
      return (
        <>
          <Cloud dark dy={-4} />
          <Drops />
        </>
      );
    case "SNOW":
      return (
        <>
          <Cloud dy={-4} />
          <Flakes />
        </>
      );
    case "THUNDERSTORM":
      return (
        <>
          <Cloud dark dy={-6} />
          <Bolt />
        </>
      );
  }
}

interface WeatherIconProps {
  condition: Condition;
  isDay?: boolean;
  size?: number;
  className?: string;
}

export function WeatherIcon({ condition, isDay = true, size = 32, className }: WeatherIconProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      role="img"
      aria-label={conditionLabel(condition, isDay)}
      className={className}
    >
      {conditionArt(condition, isDay)}
    </svg>
  );
}

const ACTIVITY_PATHS: Record<Activity, string> = {
  // Mountain with a snow cap.
  SKIING: "M3 20l6.5-11 3.5 5.5 2.5-3.5L21 20zM9.5 9l-2 3.4 2-1 2 1.2z",
  // A curling wave.
  SURFING:
    "M2 16c2 0 3-1.5 5-1.5s3 1.5 5 1.5 3-1.5 5-1.5 3 1.5 5 1.5v3c-2 0-3-1.5-5-1.5s-3 1.5-5 1.5-3-1.5-5-1.5-3 1.5-5 1.5zM5 12c0-4.4 3.6-8 8-8 2.5 0 4.6 1.1 6 2.9-3.9-.6-7 1.6-7.7 5.1-2-.6-4.3-.6-6.3 0z",
  // A pine tree.
  OUTDOOR_SIGHTSEEING: "M12 2l5 7h-2.5l4 5.5h-3l4 5.5H5.5l4-5.5h-3l4-5.5H8zM11 20h2v3h-2z",
  // A museum front.
  INDOOR_SIGHTSEEING: "M12 2l10 5v2H2V7zM4 10h2.5v8H4zm4.5 0H11v8H8.5zm4.5 0h2.5v8H13zm4.5 0H20v8h-2.5zM2 19h20v3H2z",
};

export function ActivityIcon({ activity }: { activity: Activity }) {
  return (
    <svg viewBox="0 0 24 24" width={22} height={22} aria-hidden="true" fill="currentColor">
      <path d={ACTIVITY_PATHS[activity]} />
    </svg>
  );
}

export const SearchIcon = () => (
  <svg viewBox="0 0 24 24" width={22} height={22} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round">
    <circle cx={10.5} cy={10.5} r={6.5} />
    <line x1={15.5} y1={15.5} x2={20.5} y2={20.5} />
  </svg>
);

export const PinIcon = () => (
  <svg viewBox="0 0 24 24" width={18} height={18} aria-hidden="true" fill="currentColor">
    <path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z" />
  </svg>
);

export const DropIcon = () => (
  <svg viewBox="0 0 24 24" width={11} height={11} aria-hidden="true" fill="currentColor">
    <path d="M12 2.5S5 10.4 5 15a7 7 0 0 0 14 0c0-4.6-7-12.5-7-12.5z" />
  </svg>
);

/** Small line glyphs for card headers and toolbar buttons. */
export type GlyphName =
  | "clock"
  | "calendar"
  | "sun"
  | "sunset"
  | "sunrise"
  | "wind"
  | "drop"
  | "thermometer"
  | "humidity"
  | "eye"
  | "gauge"
  | "star"
  | "menu"
  | "close"
  | "minus";

const GLYPHS: Record<GlyphName, React.ReactNode> = {
  clock: (
    <>
      <circle cx={12} cy={12} r={8.5} />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  calendar: (
    <>
      <rect x={4} y={5.5} width={16} height={14} rx={2.5} />
      <path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" />
    </>
  ),
  sun: (
    <>
      <circle cx={12} cy={12} r={4} />
      <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4" />
    </>
  ),
  sunset: (
    <>
      <path d="M7 16a5 5 0 0 1 10 0M3 19h18M12 4v5M9.5 6.5 12 9l2.5-2.5" />
    </>
  ),
  sunrise: (
    <>
      <path d="M7 16a5 5 0 0 1 10 0M3 19h18M12 9V4M9.5 6.5 12 4l2.5 2.5" />
    </>
  ),
  wind: <path d="M3 9h11a3 3 0 1 0-3-3M3 15h15a3 3 0 1 1-3 3M3 12h7" />,
  drop: <path d="M12 3.5s-6 6.8-6 11a6 6 0 0 0 12 0c0-4.2-6-11-6-11z" />,
  thermometer: (
    <>
      <path d="M10 14.5V5a2 2 0 0 1 4 0v9.5a4 4 0 1 1-4 0z" />
      <path d="M12 10v6" />
    </>
  ),
  humidity: (
    <>
      <path d="M8 4s-4 4.5-4 7.3a4 4 0 0 0 8 0C12 8.5 8 4 8 4z" />
      <path d="M16.5 10s-3 3.4-3 5.5a3 3 0 0 0 6 0c0-2.1-3-5.5-3-5.5z" />
    </>
  ),
  eye: (
    <>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
      <circle cx={12} cy={12} r={3} />
    </>
  ),
  gauge: (
    <>
      <path d="M4.5 17a8.5 8.5 0 1 1 15 0" />
      <path d="M12 13l4-4" />
    </>
  ),
  star: <path d="m12 3.8 2.5 5.2 5.7.8-4.1 4 1 5.6L12 16.7l-5.1 2.7 1-5.6-4.1-4 5.7-.8z" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  minus: <path d="M7 12h10" />,
};

export function Glyph({ name, size = 16 }: { name: GlyphName; size?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {GLYPHS[name]}
    </svg>
  );
}

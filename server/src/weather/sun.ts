const DAY_MS = 86_400_000;
const rad = Math.PI / 180;

/**
 * Sunrise and sunset (UTC milliseconds) on a local date, accurate to a few
 * minutes: https://en.wikipedia.org/wiki/Sunrise_equation. Both are null when
 * the sun doesn't cross the horizon, and `alwaysUp` says which way round that is.
 */
export function sunTimes(date: string, latitude: number, longitude: number) {
  // Days since 1 January 2000 at noon UTC, moved to solar noon at this longitude.
  const day = Math.round((Date.parse(`${date}T12:00Z`) - Date.UTC(2000, 0, 1, 12)) / DAY_MS) - longitude / 360;
  const anomaly = (357.5291 + 0.98560028 * day) * rad;
  const centre = 1.9148 * Math.sin(anomaly) + 0.02 * Math.sin(2 * anomaly) + 0.0003 * Math.sin(3 * anomaly);
  const ecliptic = anomaly + (centre + 180 + 102.9372) * rad;
  const noon = Date.UTC(2000, 0, 1, 12) + (day + 0.0053 * Math.sin(anomaly) - 0.0069 * Math.sin(2 * ecliptic)) * DAY_MS;
  const declination = Math.asin(Math.sin(ecliptic) * Math.sin(23.4397 * rad));
  const cosHour =
    (Math.sin(-0.833 * rad) - Math.sin(latitude * rad) * Math.sin(declination)) /
    (Math.cos(latitude * rad) * Math.cos(declination));
  if (Math.abs(cosHour) > 1) return { rise: null, set: null, alwaysUp: cosHour < -1 };
  const half = (Math.acos(cosHour) / (2 * Math.PI)) * DAY_MS;
  return { rise: noon - half, set: noon + half, alwaysUp: false };
}

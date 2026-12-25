// Hand-written to match server/src/graphql/schema.ts. See the README for why
// these aren't generated yet.

export type Activity = "SKIING" | "SURFING" | "OUTDOOR_SIGHTSEEING" | "INDOOR_SIGHTSEEING";

export type Condition =
  | "CLEAR"
  | "PARTLY_CLOUDY"
  | "CLOUDY"
  | "FOG"
  | "DRIZZLE"
  | "RAIN"
  | "SNOW"
  | "THUNDERSTORM";

export interface CurrentConditions {
  temperatureC: number;
  feelsLikeC: number;
  humidity: number;
  windKmh: number;
  condition: Condition;
  isDay: boolean;
  source: string;
}

export interface HourForecast {
  time: string;
  temperatureC: number;
  condition: Condition;
  precipitationChance: number | null;
  isDay: boolean;
}

export interface DayForecast {
  date: string;
  condition: Condition;
  tempMaxC: number;
  tempMinC: number;
  precipitationChance: number | null;
  uvIndexMax: number | null;
  sunrise: string | null;
  sunset: string | null;
}

export interface DayScore {
  date: string;
  score: number | null;
  reason: string;
}

export interface RankedActivity {
  activity: Activity;
  averageScore: number | null;
  days: DayScore[];
}

export interface Place {
  location: { name: string; region: string | null; country: string | null };
  utcOffsetSeconds: number;
  current: CurrentConditions;
  hourly: HourForecast[];
  daily: DayForecast[];
  activities: RankedActivity[];
}

const QUERY = `
  query Place($name: String!) {
    place(name: $name) {
      location { name region country }
      utcOffsetSeconds
      current { temperatureC feelsLikeC humidity windKmh condition isDay source }
      hourly { time temperatureC condition precipitationChance isDay }
      daily { date condition tempMaxC tempMinC precipitationChance uvIndexMax sunrise sunset }
      activities { activity averageScore days { date score reason } }
    }
  }
`;

/** Returns null when no place matches. Throws an Error with a message fit to show. */
export async function fetchPlace(name: string, signal: AbortSignal): Promise<Place | null> {
  const response = await fetch("/graphql", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ query: QUERY, variables: { name } }),
    signal,
  });
  const body = await response.json().catch(() => null);
  if (body?.errors?.length) throw new Error(body.errors[0].message);
  if (!response.ok || !body?.data) throw new Error("Couldn't reach the server. Is it running?");
  return body.data.place;
}

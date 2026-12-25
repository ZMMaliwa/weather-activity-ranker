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
  windDirectionDeg: number | null;
  windGustKmh: number | null;
  dewPointC: number | null;
  pressureHpa: number | null;
  visibilityKm: number | null;
  uvIndex: number | null;
  condition: Condition;
  isDay: boolean;
  source: string;
}

export interface HourForecast {
  time: string;
  temperatureC: number;
  condition: Condition;
  precipitationChance: number | null;
  uvIndex: number | null;
  isDay: boolean;
}

export interface DayForecast {
  date: string;
  condition: Condition;
  tempMaxC: number;
  tempMinC: number;
  precipitationMm: number;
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

/** Just enough for a card in the locations list. */
export interface PlaceSummary {
  location: Place["location"];
  utcOffsetSeconds: number;
  current: Pick<CurrentConditions, "temperatureC" | "condition" | "isDay">;
  daily: Pick<DayForecast, "tempMaxC" | "tempMinC" | "sunrise" | "sunset">[];
}

const PLACE_QUERY = `
  query Place($name: String!) {
    place(name: $name) {
      location { name region country }
      utcOffsetSeconds
      current {
        temperatureC feelsLikeC humidity windKmh windDirectionDeg windGustKmh
        dewPointC pressureHpa visibilityKm uvIndex condition isDay source
      }
      hourly { time temperatureC condition precipitationChance uvIndex isDay }
      daily {
        date condition tempMaxC tempMinC precipitationMm precipitationChance
        uvIndexMax sunrise sunset
      }
      activities { activity averageScore days { date score reason } }
    }
  }
`;

// The list only needs a few fields, and GraphQL lets it ask for just those.
// The server's field resolvers then skip the hourly data and the ranking.
const SUMMARY_QUERY = `
  query PlaceSummary($name: String!) {
    place(name: $name) {
      location { name region country }
      utcOffsetSeconds
      current { temperatureC condition isDay }
      daily { tempMaxC tempMinC sunrise sunset }
    }
  }
`;

/** Returns null when no place matches. Throws an Error with a message fit to show. */
export function fetchPlace(name: string, signal?: AbortSignal): Promise<Place | null> {
  return request<Place>(PLACE_QUERY, name, signal);
}

export function fetchPlaceSummary(name: string, signal?: AbortSignal): Promise<PlaceSummary | null> {
  return request<PlaceSummary>(SUMMARY_QUERY, name, signal);
}

async function request<T>(query: string, name: string, signal?: AbortSignal): Promise<T | null> {
  const response = await fetch("/graphql", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ query, variables: { name } }),
    signal,
  });
  const body = await response.json().catch(() => null);
  if (body?.errors?.length) throw new Error(body.errors[0].message);
  if (!response.ok || !body?.data) throw new Error("Couldn't reach the server. Is it running?");
  return body.data.place;
}

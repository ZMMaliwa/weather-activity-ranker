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
  /** The reason as a plain sentence. */
  explanation: string;
}

export interface RankedActivity {
  activity: Activity;
  averageScore: number | null;
  days: DayScore[];
}

export interface PlaceLocation {
  id: string | null;
  name: string;
  region: string | null;
  country: string | null;
  countryCode: string | null;
}

/** How to ask for a place: an id picks exactly one, a name takes the best match. */
export type PlaceRef = { id: string } | { name: string };

export interface Place {
  location: PlaceLocation;
  /** Who to credit for the data. */
  source: { name: string; url: string };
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
  query Place($name: String, $id: ID) {
    place(name: $name, id: $id) {
      location { id name region country countryCode }
      source { name url }
      utcOffsetSeconds
      current {
        temperatureC feelsLikeC humidity windKmh windDirectionDeg windGustKmh
        dewPointC pressureHpa visibilityKm uvIndex condition isDay
      }
      hourly { time temperatureC condition precipitationChance uvIndex isDay }
      daily {
        date condition tempMaxC tempMinC precipitationMm precipitationChance
        uvIndexMax sunrise sunset
      }
      activities { activity averageScore days { date score reason explanation } }
    }
  }
`;

// The list only needs a few fields, and GraphQL lets it ask for just those.
// The server's field resolvers then skip the hourly data and the ranking.
const SUMMARY_QUERY = `
  query PlaceSummary($name: String, $id: ID) {
    place(name: $name, id: $id) {
      location { id name region country countryCode }
      utcOffsetSeconds
      current { temperatureC condition isDay }
      daily { tempMaxC tempMinC sunrise sunset }
    }
  }
`;

const SEARCH_QUERY = `
  query SearchPlaces($query: String!) {
    searchPlaces(query: $query, limit: 6) { id name region country countryCode }
  }
`;

/** Returns null when no place matches. Throws an Error with a message fit to show. */
export async function fetchPlace(ref: PlaceRef, signal?: AbortSignal): Promise<Place | null> {
  return (await request<{ place: Place | null }>(PLACE_QUERY, ref, signal)).place;
}

export async function fetchPlaceSummary(ref: PlaceRef, signal?: AbortSignal): Promise<PlaceSummary | null> {
  return (await request<{ place: PlaceSummary | null }>(SUMMARY_QUERY, ref, signal)).place;
}

/** Up to six suggestions for what's been typed so far. */
export async function searchPlaces(query: string, signal?: AbortSignal): Promise<PlaceLocation[]> {
  return (await request<{ searchPlaces: PlaceLocation[] }>(SEARCH_QUERY, { query }, signal)).searchPlaces ?? [];
}

/**
 * In development Vite proxies /graphql to the API. A production build can point
 * straight at it instead with VITE_API_URL, e.g. https://api.example.com/graphql.
 */
const API_URL = import.meta.env.VITE_API_URL || "/graphql";

async function request<T>(query: string, variables: object, signal?: AbortSignal): Promise<T> {
  const response = await fetch(API_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ query, variables }),
    signal,
  });
  const body = await response.json().catch(() => null);
  if (body?.errors?.length) throw new Error(body.errors[0].message);
  if (!response.ok || !body?.data) throw new Error("Couldn't reach the server. Is it running?");
  return body.data;
}

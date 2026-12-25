export type Activity = "SKIING" | "SURFING" | "OUTDOOR_SIGHTSEEING" | "INDOOR_SIGHTSEEING";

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

export interface CityRanking {
  location: { name: string; region: string | null; country: string | null };
  activities: RankedActivity[];
}

const QUERY = `
  query CityRanking($city: String!) {
    cityRanking(city: $city) {
      location { name region country }
      activities { activity averageScore days { date score reason } }
    }
  }
`;

/** Returns null when no place matches. Throws an Error with a message fit to show. */
export async function fetchCityRanking(city: string, signal: AbortSignal): Promise<CityRanking | null> {
  const response = await fetch("/graphql", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ query: QUERY, variables: { city } }),
    signal,
  });
  const body = await response.json().catch(() => null);
  if (body?.errors?.length) throw new Error(body.errors[0].message);
  if (!response.ok || !body?.data) throw new Error("Couldn't reach the server. Is it running?");
  return body.data.cityRanking;
}

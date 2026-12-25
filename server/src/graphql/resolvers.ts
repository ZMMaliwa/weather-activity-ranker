import { GraphQLError } from "graphql";
import type { PlaceService } from "../place/placeService.ts";
import { WeatherProviderError, type Location } from "../weather/types.ts";

const MAX_NAME_LENGTH = 100;
const MAX_SUGGESTIONS = 10;
const MIN_QUERY_LENGTH = 2;

/** What the place resolver hands to the field resolvers below it. */
interface PlaceParent {
  location: Location;
}

export function createResolvers(service: PlaceService) {
  return {
    Query: {
      async place(_parent: unknown, args: { name?: string | null; id?: string | null }): Promise<PlaceParent | null> {
        const name = args.name?.trim();
        const id = args.id?.trim();
        if (id && name) throw badInput("Give a name or an id, not both.");
        if (id) {
          if (!/^[\w-]{1,40}$/.test(id)) throw badInput("That place id isn't valid.");
          const location = await upstream(() => service.findPlace({ id }));
          return location && { location };
        }
        if (!name || name.length > MAX_NAME_LENGTH) throw badInput("Enter a city or town name.");
        const location = await upstream(() => service.findPlace({ name }));
        return location && { location };
      },

      async searchPlaces(_parent: unknown, args: { query: string; limit?: number | null }) {
        const query = args.query.trim();
        if (query.length < MIN_QUERY_LENGTH || query.length > MAX_NAME_LENGTH) return [];
        const limit = Math.min(Math.max(args.limit ?? 6, 1), MAX_SUGGESTIONS);
        return upstream(() => service.searchPlaces(query, limit));
      },
    },
    // Each field loads its data only when asked for, so a query for just the
    // location never fetches a forecast. The forecast is cached and shared, so
    // asking for several of these still costs one Open-Meteo call.
    Place: {
      source: async ({ location }: PlaceParent) => (await upstream(() => service.forecast(location))).source,
      utcOffsetSeconds: async ({ location }: PlaceParent) =>
        (await upstream(() => service.forecast(location))).utcOffsetSeconds,
      current: ({ location }: PlaceParent) => upstream(() => service.current(location)),
      hourly: async ({ location }: PlaceParent) =>
        (await upstream(() => service.forecast(location))).hours,
      daily: async ({ location }: PlaceParent) =>
        (await upstream(() => service.forecast(location))).days,
      activities: ({ location }: PlaceParent) => upstream(() => service.rankActivities(location)),
    },
  };
}

function badInput(message: string) {
  return new GraphQLError(message, { extensions: { code: "BAD_USER_INPUT" } });
}

/**
 * The fields of one place share a cached forecast, so a failure reaches each of
 * them as the same error object. Log it once, not once per field.
 */
const logged = new WeakSet<object>();

/** Turns provider failures into a friendly error without leaking upstream details. */
async function upstream<T>(load: () => Promise<T>): Promise<T> {
  try {
    return await load();
  } catch (error) {
    if (!(error instanceof WeatherProviderError)) throw error;
    if (!logged.has(error)) {
      logged.add(error);
      console.error(error);
    }
    throw new GraphQLError("The weather service isn't responding. Try again shortly.", {
      extensions: { code: "WEATHER_UNAVAILABLE" },
    });
  }
}

import { GraphQLError } from "graphql";
import type { PlaceService } from "../place/placeService.ts";
import { WeatherProviderError, type Location } from "../weather/types.ts";

const MAX_NAME_LENGTH = 100;

/** What the place resolver hands to the field resolvers below it. */
interface PlaceParent {
  location: Location;
}

export function createResolvers(service: PlaceService) {
  return {
    Query: {
      async place(_parent: unknown, args: { name: string }): Promise<PlaceParent | null> {
        const name = args.name.trim();
        if (!name || name.length > MAX_NAME_LENGTH) {
          throw new GraphQLError("Enter a city or town name.", {
            extensions: { code: "BAD_USER_INPUT" },
          });
        }
        const location = await upstream(() => service.findPlace(name));
        return location && { location };
      },
    },
    // Each field fetches only what it needs, so a client asking for just the
    // ranking never pays for the current-conditions call.
    Place: {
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

/** Turns provider failures into a friendly error without leaking upstream details. */
async function upstream<T>(load: () => Promise<T>): Promise<T> {
  try {
    return await load();
  } catch (error) {
    if (!(error instanceof WeatherProviderError)) throw error;
    console.error(error);
    throw new GraphQLError("The weather service isn't responding. Try again shortly.", {
      extensions: { code: "WEATHER_UNAVAILABLE" },
    });
  }
}

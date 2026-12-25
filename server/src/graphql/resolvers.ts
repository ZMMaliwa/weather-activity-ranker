import { GraphQLError } from "graphql";
import type { RankingService } from "../ranking/rankingService.ts";
import { WeatherProviderError } from "../weather/types.ts";

const MAX_CITY_LENGTH = 100;

export function createResolvers(service: RankingService) {
  return {
    Query: {
      async cityRanking(_parent: unknown, args: { city: string }) {
        const city = args.city.trim();
        if (!city || city.length > MAX_CITY_LENGTH) {
          throw new GraphQLError("Enter a city or town name.", {
            extensions: { code: "BAD_USER_INPUT" },
          });
        }
        try {
          return await service.rankCity(city);
        } catch (error) {
          if (!(error instanceof WeatherProviderError)) throw error;
          console.error(error);
          throw new GraphQLError("The weather service isn't responding. Try again shortly.", {
            extensions: { code: "WEATHER_UNAVAILABLE" },
          });
        }
      },
    },
  };
}

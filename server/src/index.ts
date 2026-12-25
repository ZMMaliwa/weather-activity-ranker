import { ApolloServer } from "@apollo/server";
import { startStandaloneServer } from "@apollo/server/standalone";
import { createResolvers } from "./graphql/resolvers.ts";
import { typeDefs } from "./graphql/schema.ts";
import { PlaceService } from "./place/placeService.ts";
import { scorers } from "./scoring/index.ts";
import { CachedCurrentProvider, CachedWeatherProvider } from "./weather/cachedProvider.ts";
import { FallbackCurrentProvider } from "./weather/fallbackProvider.ts";
import { OpenMeteoProvider } from "./weather/openMeteo.ts";
import { OpenWeatherProvider } from "./weather/openWeather.ts";
import type { CurrentConditionsProvider } from "./weather/types.ts";

// Reads server/.env when there is one. Real environment variables win.
try {
  process.loadEnvFile(new URL("../.env", import.meta.url));
} catch {
  // No .env file, which is fine.
}

const weather = new CachedWeatherProvider(new OpenMeteoProvider());

// The forecast already includes a current reading, so it doubles as the fallback
// at no extra cost. OpenWeather is used on top of it only when a key is set.
const fromForecast: CurrentConditionsProvider = {
  getCurrent: async (location) => (await weather.getForecast(location)).current,
};
const apiKey = process.env.OPENWEATHER_API_KEY?.trim();
const current = apiKey
  ? new FallbackCurrentProvider(new CachedCurrentProvider(new OpenWeatherProvider(apiKey)), fromForecast)
  : fromForecast;

const service = new PlaceService(weather, current, scorers);
const server = new ApolloServer({ typeDefs, resolvers: createResolvers(service) });

const { url } = await startStandaloneServer(server, {
  listen: { port: Number(process.env.PORT ?? 4000) },
});
console.log(`GraphQL server ready at ${url}`);
console.log(`Current conditions from ${apiKey ? "OpenWeather (falls back to Open-Meteo)" : "Open-Meteo"}`);

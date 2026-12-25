import { startStandaloneServer } from "@apollo/server/standalone";
import { createApolloServer, rateLimitedContext } from "./graphql/server.ts";
import { RateLimiter } from "./lib/rateLimiter.ts";
import { PlaceService } from "./place/placeService.ts";
import { scorers } from "./scoring/index.ts";
import { CachedWeatherProvider } from "./weather/cachedProvider.ts";
import { OpenMeteoProvider } from "./weather/openMeteo.ts";

// Reads server/.env when there is one. Real environment variables win.
try {
  process.loadEnvFile(new URL("../.env", import.meta.url));
} catch {
  // No .env file, which is fine.
}

const weather = new CachedWeatherProvider(new OpenMeteoProvider());
const service = new PlaceService(weather, scorers);
const server = createApolloServer(service);

// Typing in the search box sends a request every few keystrokes, so 120 a
// minute is generous for one person and still stops a script from draining
// Open-Meteo's fair-use allowance for everyone. Many people can share one
// address (mobile networks, offices), so it can be raised with
// RATE_LIMIT_PER_MINUTE where that's expected.
const perMinute = Number(process.env.RATE_LIMIT_PER_MINUTE) || 120;
const limiter = new RateLimiter(perMinute, 60_000);

const { url } = await startStandaloneServer(server, {
  listen: { port: Number(process.env.PORT ?? 4000) },
  context: rateLimitedContext(limiter),
});
console.log(`GraphQL server ready at ${url} (up to ${perMinute} requests a minute per client)`);

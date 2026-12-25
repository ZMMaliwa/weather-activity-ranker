import { startStandaloneServer } from "@apollo/server/standalone";
import { GraphQLError } from "graphql";
import { createApolloServer } from "./graphql/server.ts";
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

// Typing in the search box sends a request every few keystrokes, so this is
// generous for a person and still stops a script from draining Open-Meteo's
// fair-use allowance for everyone.
const limiter = new RateLimiter(120, 60_000);

const { url } = await startStandaloneServer(server, {
  listen: { port: Number(process.env.PORT ?? 4000) },
  async context({ req }) {
    // Behind a proxy this would need the forwarded address, from a trusted proxy only.
    if (!limiter.allow(req.socket.remoteAddress ?? "unknown")) {
      throw new GraphQLError("Too many requests. Wait a minute and try again.", {
        extensions: { code: "RATE_LIMITED", http: { status: 429 } },
      });
    }
    return {};
  },
});
console.log(`GraphQL server ready at ${url}`);

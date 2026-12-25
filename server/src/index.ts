import { fileURLToPath } from "node:url";
import { createApp } from "./app.ts";
import { createApolloServer } from "./graphql/server.ts";
import { RateLimiter } from "./lib/rateLimiter.ts";
import { PlaceService } from "./place/placeService.ts";
import { scorers } from "./scoring/index.ts";
import { CachedWeatherProvider } from "./weather/cachedProvider.ts";
import { FallbackWeatherProvider } from "./weather/fallbackProvider.ts";
import { MetNorwayForecasts } from "./weather/metNorway.ts";
import { OpenMeteoProvider } from "./weather/openMeteo.ts";

// Reads server/.env when there is one. Real environment variables win.
try {
  process.loadEnvFile(new URL("../.env", import.meta.url));
} catch {
  // No .env file, which is fine.
}

// Open-Meteo limits requests per address, and free hosts share theirs with other
// apps, so it can refuse us however little we ask for. MET Norway steps in then,
// but only when MET_USER_AGENT says who is asking, as its terms require.
const openMeteo = new OpenMeteoProvider();
const metUserAgent = process.env.MET_USER_AGENT;
const weather = new CachedWeatherProvider(
  metUserAgent
    ? new FallbackWeatherProvider(
        openMeteo,
        new MetNorwayForecasts(metUserAgent, (location) => openMeteo.getWaves(location)),
      )
    : openMeteo,
);
const service = new PlaceService(weather, scorers);
const server = createApolloServer(service);

// Typing in the search box sends a request every few keystrokes, so 120 a
// minute is generous for one person and still stops a script from draining
// Open-Meteo's fair-use allowance for everyone. Many people can share one
// address (mobile networks, offices), so it can be raised with
// RATE_LIMIT_PER_MINUTE where that's expected.
const perMinute = Number(process.env.RATE_LIMIT_PER_MINUTE) || 120;
const limiter = new RateLimiter(perMinute, 60_000);

await server.start();
const app = createApp(server, limiter, {
  // Hosts put proxies in front (two on Render); TRUST_PROXY says how many, so
  // each visitor gets their own limit instead of sharing the proxy's.
  trustProxy: Number(process.env.TRUST_PROXY) || 0,
  corsOrigin: process.env.CORS_ORIGIN || undefined,
  staticDir: fileURLToPath(new URL("../../client/dist", import.meta.url)),
});

const port = Number(process.env.PORT ?? 4000);
app.listen(port, () => {
  console.log(`Server ready at http://localhost:${port}/graphql (up to ${perMinute} requests a minute per client)`);
});

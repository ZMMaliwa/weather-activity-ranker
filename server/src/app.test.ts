import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { createApp, type AppOptions } from "./app.ts";
import { createApolloServer } from "./graphql/server.ts";
import { RateLimiter } from "./lib/rateLimiter.ts";
import { PlaceService } from "./place/placeService.ts";
import { scorers } from "./scoring/index.ts";
import { CachedWeatherProvider } from "./weather/cachedProvider.ts";
import { OpenMeteoProvider } from "./weather/openMeteo.ts";

// The real app on a real port. `{ __typename }` needs no weather, so the
// network is never touched.
const noNetwork = (async () => {
  throw new Error("no network in these tests");
}) as typeof fetch;

const stops: (() => Promise<void>)[] = [];
afterEach(async () => {
  await Promise.all(stops.splice(0).map((stop) => stop()));
});

async function start(options: AppOptions = {}, limit = 100) {
  const server = createApolloServer(new PlaceService(new CachedWeatherProvider(new OpenMeteoProvider(noNetwork)), scorers));
  await server.start();
  const http = createApp(server, new RateLimiter(limit, 60_000), options).listen(0);
  await new Promise((resolve) => http.once("listening", resolve));
  stops.push(async () => {
    await new Promise((resolve) => http.close(resolve));
    await server.stop();
  });
  return `http://127.0.0.1:${(http.address() as AddressInfo).port}`;
}

const ask = (base: string, headers: Record<string, string> = {}) =>
  fetch(`${base}/graphql`, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify({ query: "{ __typename }" }),
  });

describe("createApp", () => {
  it("answers GraphQL at /graphql and a health check at /healthz", async () => {
    const base = await start();
    const res = await ask(base);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ data: { __typename: "Query" } });
    expect(await (await fetch(`${base}/healthz`)).text()).toBe("ok");
  });

  it("refuses a client past its limit with a 429 over HTTP", async () => {
    const base = await start({}, 2);
    await ask(base);
    await ask(base);
    const res = await ask(base);
    expect(res.status).toBe(429);
    expect(res.headers.get("retry-after")).toBe("60");
    const body = await res.json();
    expect(body.errors[0].message).toBe("Too many requests. Wait a minute and try again.");
    expect(body.errors[0].extensions.code).toBe("RATE_LIMITED");
  });

  it("gives each visitor behind a trusted proxy their own limit", async () => {
    const base = await start({ trustProxy: 1 }, 1);
    expect((await ask(base, { "x-forwarded-for": "203.0.113.1" })).status).toBe(200);
    expect((await ask(base, { "x-forwarded-for": "203.0.113.1" })).status).toBe(429);
    expect((await ask(base, { "x-forwarded-for": "203.0.113.2" })).status).toBe(200);
  });

  it("ignores the forwarded header when no proxy is trusted, so it can't be used to dodge the limit", async () => {
    const base = await start({}, 1);
    expect((await ask(base, { "x-forwarded-for": "203.0.113.1" })).status).toBe(200);
    expect((await ask(base, { "x-forwarded-for": "203.0.113.2" })).status).toBe(429);
  });

  it("serves the built page, caches hashed assets for good and leaves the API alone", async () => {
    const dir = mkdtempSync(join(tmpdir(), "client-dist-"));
    stops.push(async () => rmSync(dir, { recursive: true, force: true }));
    mkdirSync(join(dir, "assets"));
    writeFileSync(join(dir, "index.html"), "<!doctype html><title>Weather</title>");
    writeFileSync(join(dir, "assets", "app-1a2b3c.js"), "console.log(1)");
    const base = await start({ staticDir: dir });

    const page = await fetch(`${base}/`);
    expect(await page.text()).toContain("<title>Weather</title>");
    expect(page.headers.get("cache-control")).toBe("no-cache");
    expect(await (await fetch(`${base}/some/where`)).text()).toContain("<title>Weather</title>");
    const asset = await fetch(`${base}/assets/app-1a2b3c.js`);
    expect(asset.headers.get("cache-control")).toBe("public, max-age=31536000, immutable");
    expect((await ask(base)).status).toBe(200);
  });

  it("only allows another site to call the API when an origin is set", async () => {
    const closed = await start();
    expect((await ask(closed, { origin: "https://elsewhere.example" })).headers.get("access-control-allow-origin")).toBeNull();

    const open = await start({ corsOrigin: "https://app.example" });
    const preflight = await fetch(`${open}/graphql`, { method: "OPTIONS" });
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get("access-control-allow-origin")).toBe("https://app.example");
  });
});

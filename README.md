# Weather Activity Ranker

Search for a city or town to see how good the next 7 days look for skiing, surfing, outdoor sightseeing and indoor sightseeing. The page also shows the current weather, the next 24 hours and a 7-day forecast. The UI is styled after the weather app on Samsung phones.

## Running it

You need Node 22.18 or newer.

```bash
npm install
cp server/.env.example server/.env   # optional, see below
npm run dev
```

The app runs at http://localhost:5173 and the GraphQL API at http://localhost:4000.

```bash
npm test
npm run typecheck
```

**API keys.** You don't need one. Forecasts and rankings come from [Open-Meteo](https://open-meteo.com/), which is free and has no keys. If you put an `OPENWEATHER_API_KEY` in `server/.env`, live "right now" conditions come from [OpenWeather](https://openweathermap.org/) instead. When that key is missing, not yet active (new keys take a couple of hours) or the call fails, the server quietly uses Open-Meteo's current reading, so the page looks the same either way. The footer shows which service supplied the reading.

## Architecture

One repo, two npm workspaces, TypeScript throughout: `server` (Node, Apollo Server) and `client` (React, Vite).

```
React client ──GraphQL──▶ resolvers ──▶ PlaceService ──▶ WeatherProvider (cache → Open-Meteo)
                                            │         └─▶ CurrentConditionsProvider
                                            │               (cache → OpenWeather, falls back to Open-Meteo)
                                            ▼
                                     rankActivities ──▶ one scorer per activity
```

| Folder in `server/src` | What it does |
| --- | --- |
| `weather` | Calls Open-Meteo and OpenWeather and maps their responses to our own types (`Forecast`, `DayWeather`, `Condition`…). Caching and fallback are wrappers around the providers. |
| `scoring` | One pure function per activity: a day's weather in, a score and a reason out |
| `ranking` | Averages the daily scores and sorts the activities |
| `place` | `PlaceService`, the only thing the GraphQL layer talks to |
| `graphql` | Schema, resolvers, input checks and error messages |

| Folder in `client/src` | What it does |
| --- | --- |
| `api` | The one GraphQL query and its types |
| `usePlace.ts` | Search state, cancelling stale requests and remembering the last city |
| `components` | The cards on screen: current conditions, hourly, activities, 7-day and detail tiles |
| `format.ts` | Labels and date and time formatting, kept out of the components |

### Technical choices

- **One `place` query with field resolvers.** `place(name)` only does the geocoding. `current`, `hourly`, `daily` and `activities` each load their own data when they're asked for, so a client that only wants the ranking never triggers the OpenWeather call. The forecast is cached and in-flight requests are shared, so asking for `hourly`, `daily` and `activities` together still costs one Open-Meteo call. There's a test that counts the calls.
- **Providers sit behind interfaces.** Only `openMeteo.ts` and `openWeather.ts` know what those APIs return. Weather codes from both are mapped to one small `Condition` type, so the client never sees WMO codes or OpenWeather ids.
- **OpenWeather only does the "right now" reading.** Its free tier has no 7-day daily forecast and no wave data, so it couldn't drive the ranking. It's used where it adds something and is easy to switch off.
- **Fallbacks rather than failures.** If the marine API fails, surfing shows as "not available" and the other three are still ranked. If OpenWeather fails, the current reading from the already-cached forecast is used instead.
- **Scorers are separate and pure.** They need no network or mocks to test, and each can change without touching the others. A new activity needs a scorer, an entry in `scoring/index.ts`, a value in the GraphQL enum and a label in the client.
- **Ranking happens on the server.** Any other client gets the same results.
- **"Not available" is different from 0.** A city with no wave data shows surfing as not available. A score of 0 means we have the data and conditions are bad.
- **No GraphQL client library.** The UI sends one query, so a small `fetch` function is enough. I'd bring in Apollo Client or urql with generated types once there were more queries.
- **Secrets stay on the server.** The OpenWeather key is read from `server/.env` (git-ignored) and never reaches the browser. Errors are logged by host only, never by full URL, so the key can't end up in logs or error messages.

### How scoring works

Each day gets 0 to 100 per activity, and the overall rank uses the 7-day average.

- **Skiing:** snow cover and wind matter most, then fresh snow and cold.
- **Surfing:** wave height first, then wave period, wind and temperature.
- **Outdoor sightseeing:** rain and extreme temperatures count heavily against a day. Sun and light wind help.
- **Indoor sightseeing:** 50 to 90, rising as the weather outside gets worse.

The thresholds are sensible guesses, not values checked with skiers or surfers.

### The UI

The layout and cards are styled after the Samsung weather app. The animated sky behind them is modelled on the iPhone Weather backgrounds: deep, smooth gradients, soft clouds drifting at three depths, rain in depth with drops landing on the "glass", out-of-focus snowflakes up close, faint sun rays, and lightning that lights the clouds from above.

- **The sky shows both the weather and the time of day.** `sky.ts` works out the time of day (dawn, day, dusk or night) from the place's own clock and today's sunrise and sunset, then turns that and the current condition into a scene. A rainy night gets a near-black sky, dark clouds and falling rain. A clear night gets stars and a moon. A clear evening gets a low, warm sun. Storms add lightning, and snow and fog have their own layers. The scene logic is a pure function with its own tests, and `SkyBackdrop` only draws it.
- **Local time comes from the place, not the browser.** The API returns the place's UTC offset, so looking at Tokyo from Johannesburg shows Tokyo's evening sky, and the clock ticks once a minute.
- **A sunrise and sunset arc**, as on Samsung phones: the sun moves along a half circle between the two times, with the part already travelled filled in. Before sunrise and after sunset it counts down to the next sunrise. In polar day or night, when there's no real sunrise or sunset, the arc is hidden.
- Weather and activity icons are inline SVG, and the sky is CSS animation, so there's no icon library or image assets. Animations stop if the device asks for reduced motion.
- Tap an activity to see its score for each day.
- **Previewing skies:** the real weather rarely shows every scene, so in dev you can force one with `?sky=CONDITION:phase`, e.g. http://localhost:5173/?sky=RAIN:night or `?sky=SNOW:dawn`. Production builds ignore it.

### Scaling

Forecasts are cached in memory for 30 minutes, current readings for 10 minutes and locations for 24 hours, and identical requests at the same moment share one upstream call. With several server instances I'd move that cache to Redis behind the same provider interfaces, and add rate limiting in front of the API, mainly to protect the OpenWeather quota.

## How AI assisted

I used an AI coding assistant heavily on this project. It proposed the architecture, the scoring approach and the trade-offs from the test brief, and I agreed to them. It then wrote most of the code, the tests and the first draft of this README.

The direction was mine: the Samsung-style UI, bringing in OpenWeather, and keeping Open-Meteo for the forecast because OpenWeather's free tier can't supply 7 days or waves. I checked the result by running the app against the live APIs on sunny, rainy and night-time cities.

A couple of things the tests caught along the way: the first version of the "one forecast call per request" test failed because the test was built without the cache, which showed that the deduplication depends on the cache wrapper and not on the resolvers. I left the test in to guard against that.

The tests, type checks and build pass. They use sample weather responses, not live ones.

## Omissions and trade-offs

| Left out | Why | What I'd do next |
| --- | --- | --- |
| Checking for actual ski slopes or surf beaches | Open-Meteo only provides weather, so a snowy city with no slopes can still score for skiing | Add a places data source and use it to filter activities |
| Choosing between places with the same name | The top match is used, and its region and country are shown | Search-as-you-type with a list of matches |
| Saved locations and swiping between them, like the phone app | Nice to have, but not what's being assessed | Store a list in `localStorage` and add a swipeable carousel |
| Weather alerts, air quality, hourly detail per day | More API calls and UI for little gain against the brief | Add them as extra fields on `Place`; the field resolvers make that cheap |
| Tests against the live APIs | Slow and unreliable in a normal test run | A small scheduled check that the response formats haven't changed |
| Login, database, deployment | Not needed to show the core idea | Add when there's something to save or host |

Shortcuts taken:

- **Client types are written by hand** to match the schema. I'd generate them with GraphQL Code Generator.
- **API responses are only lightly checked.** I'd validate them with a schema library such as Zod, especially for OpenWeather, where a format change would currently be caught only by the fallback.
- **Scoring uses daily figures**, so a wet night counts the same as a wet afternoon. The hourly data is already there, so I'd score daylight hours only.
- **The fallback logs a warning on every failed OpenWeather call.** With a bad key that gets noisy. I'd add a circuit breaker that stops trying for a few minutes.
- **Rain and snow are a few hundred animated DOM elements.** That's fine on modern phones, but a `<canvas>` would be cheaper on low-end devices.
- **The screen clears while a new city loads.** I'd keep the previous place on screen with a loading indicator.
- **Logging is just `console`.** I'd use structured logs with request IDs.

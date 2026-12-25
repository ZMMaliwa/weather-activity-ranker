# Weather Activity Ranker

Search for a city or town to see how good the next 7 days look for skiing, surfing, outdoor sightseeing and indoor sightseeing. It's a full weather app around that ranking, styled after the iPhone Weather app: saved places, current conditions, the next 24 hours, a 7-day forecast and detail tiles. On a desktop it switches to a sidebar layout with the same features.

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
| `api` | The GraphQL queries (the selected place, a small one for list cards, and search suggestions) and their types |
| `state` | Saved places and recent searches in `localStorage`, loading and caching a place, suggestions, and list-card summaries |
| `components` | Everything on screen: the sky, hero, hourly, 7-day, activities, detail tiles, places list and toolbar |
| `sky.ts`, `skyPalette.ts` | Works out the scene (time of day plus weather) and its colours |
| `details.ts`, `format.ts` | Pure helpers for tile sentences, compass points, temperature colours and dates, kept out of the components |

### Technical choices

- **Suggestions, then an exact id.** `searchPlaces(query)` returns up to six matches for a partial name, and `place(id:)` loads exactly the one picked, so London, Ontario is as easy to reach as London, England. `place(name:)` still works and takes the best match, for typing a name and pressing Enter.
- **One `place` query with field resolvers.** `place` itself only does the geocoding. `current`, `hourly`, `daily` and `activities` each load their own data when they're asked for, so a client that only wants the ranking never triggers the OpenWeather call. The forecast is cached and in-flight requests are shared, so asking for `hourly`, `daily` and `activities` together still costs one Open-Meteo call. There's a test that counts the calls.
- **Providers sit behind interfaces.** Only `openMeteo.ts` and `openWeather.ts` know what those APIs return. Weather codes from both are mapped to one small `Condition` type, so the client never sees WMO codes or OpenWeather ids.
- **OpenWeather only does the "right now" reading.** Its free tier has no 7-day daily forecast and no wave data, so it couldn't drive the ranking. It's used where it adds something and is easy to switch off.
- **One retry for flaky upstreams.** Open-Meteo sometimes leaves a request hanging, so a timeout, network error or 5xx gets one more try with a longer timeout. A 4xx doesn't, because it won't change.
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

The app is modelled on the iPhone Weather app.

- **Search with suggestions.** Matches appear as you type, with a flag, the region and country, and the typed letters in bold. Arrow keys and Enter pick one, and Escape clears. An empty search box shows your recent searches. On desktop, ⌘K, Ctrl+K or `/` jumps to the search box; on a phone, Cancel appears beside it, as on iOS.
- **Loading.** While a place loads, grey placeholder cards in the shape of the screen shimmer, so nothing jumps when the data arrives.
- **Saved places.** Search adds a place to your list (only after the API confirms it exists), and the list is kept in `localStorage`. Each card shows the place's local time, condition, temperature and high and low, on its own sky colours. Edit mode removes places. On a phone you swipe left and right between places, or tap the page dots in the bottom toolbar. The list button opens the full-screen list.
- **Hero.** City, a big thin temperature, condition, "H: L:" and the week's verdict in the centre. Once it scrolls away, a compact "Tokyo · 6° | Fog" header stays pinned under a frosted strip.
- **Hourly forecast.** A summary line ("Rain expected around 15:00. Wind gusts are up to 45 km/h."), then the next 24 hours with rain chance under the icons. Sunrise and sunset are slotted in where they fall.
- **7-day forecast.** Each day's low-to-high bar sits on one scale for the week and is coloured by temperature, from blue to red. Today's bar has a dot for the current temperature.
- **Detail tiles.** UV index with a scale and "use sun protection until…", a sunset tile with the sun on a day-long curve, wind with a compass, precipitation today and when it's next expected, feels like, humidity with dew point, visibility, and a pressure gauge.
- **What the week is good for comes first**, because it's the point of the app. A verdict pill in the hero ("Great week for surfing", or "Best spent indoors this week" when indoor sightseeing wins) links down to it. It's the first card, brighter than the rest and full width on desktop. The top pick gets large type, a score ring and its day-by-day scores with the best day highlighted. The other activities follow in ranked order, and each one opens to show its days.
- **Backgrounds.** Apple's own Weather backgrounds are its artwork and can't be reused, so the sky here imitates their style rather than copying them. Clouds stay where they are, with only a slight sway, while rain and snow fall and lightning flashes.
- **The sky shows both the weather and the time of day.** `sky.ts` works out dawn, day, dusk or night from the place's own clock and today's sunrise and sunset, then combines that with the current condition. It gets deep gradients, soft clouds at three depths, rain in depth with drops landing on the "glass", out-of-focus snowflakes, stars and a moon at night, a low warm sun at dawn and dusk, and lightning that lights the clouds. The scene logic is a pure function with tests; `SkyBackdrop` only draws it. Animations stop if the device asks for reduced motion.
- **Local time comes from the place, not the browser.** The API returns the place's UTC offset, so Tokyo shows Tokyo's evening sky wherever you are, and the clock ticks once a minute.
- **Desktop has the same features in a different layout**, like the Mac and iPad app: the list becomes a permanent sidebar, the hero sits above a four-column grid, the 7-day list and the activities sit side by side, and the tiles fill in below. The toolbar and swiping are phone-only. This is all CSS, with one set of components.
- **Two queries, sized to the screen.** List cards use a small summary query (location, current reading, today's high and low), so the server's field resolvers skip the hourly data and the ranking for them.
- **Mixed sources are kept consistent.** The live reading can come from OpenWeather while the forecast comes from Open-Meteo, so today's high and low are stretched to include the live temperature, and gusts are never shown below the wind speed.
- Weather icons and tile graphics are inline SVG, and the sky is CSS, so there's no icon library or image assets.
- **Previewing skies:** the real weather rarely shows every scene, so in dev you can force one with `?sky=CONDITION:phase`, e.g. http://localhost:5173/?sky=RAIN:night or `?sky=SNOW:dawn`. Production builds ignore it.

### Scaling

Forecasts are cached in memory for 30 minutes, current readings for 10 minutes, and locations and search suggestions for 24 hours, and identical requests at the same moment share one upstream call. With several server instances I'd move that cache to Redis behind the same provider interfaces, and add rate limiting in front of the API, mainly to protect the OpenWeather quota.

## How AI assisted

I used an AI coding assistant heavily on this project. It proposed the architecture, the scoring approach and the trade-offs from the test brief, and I agreed to them. It then wrote most of the code, the tests and the first draft of this README.

The direction was mine: the iPhone-style UI and its separate desktop layout, bringing in OpenWeather, and keeping Open-Meteo for the forecast because OpenWeather's free tier can't supply 7 days or waves. I checked the result by running the app against the live APIs on sunny, rainy and night-time cities.

A couple of things the tests caught along the way: the first version of the "one forecast call per request" test failed because the test was built without the cache, which showed that the deduplication depends on the cache wrapper and not on the resolvers. I left the test in to guard against that.

The tests, type checks and build pass. They use sample weather responses, not live ones.

## Omissions and trade-offs

| Left out | Why | What I'd do next |
| --- | --- | --- |
| Checking for actual ski slopes or surf beaches | Open-Meteo only provides weather, so a snowy city with no slopes can still score for skiing | Add a places data source and use it to filter activities |
| Current location, air quality, moon phase, weather alerts, maps | Each needs another API or browser permission, for little gain against the brief | Add them as extra fields on `Place`; the field resolvers make that cheap |
| Reordering saved places, and the swipe animation between them | The swipe switches places but doesn't slide; reordering needs drag and drop | A small carousel with pointer events, and drag handles in edit mode |
| Tests against the live APIs | Slow and unreliable in a normal test run | A small scheduled check that the response formats haven't changed |
| Login, database, deployment | Not needed to show the core idea | Add when there's something to save or host |

Shortcuts taken:

- **Client types are written by hand** to match the schema. I'd generate them with GraphQL Code Generator.
- **API responses are only lightly checked.** I'd validate them with a schema library such as Zod, especially for OpenWeather, where a format change would currently be caught only by the fallback.
- **Scoring uses daily figures**, so a wet night counts the same as a wet afternoon. The hourly data is already there, so I'd score daylight hours only.
- **The fallback logs a warning on every failed OpenWeather call.** With a bad key that gets noisy. I'd add a circuit breaker that stops trying for a few minutes.
- **Suggestions don't tell apart places with the same name in the same region.** The geocoder has a district field that would separate the three Butterwicks in England, but they're rare enough that I left it out.
- **Rain and snow are a few hundred animated DOM elements.** That's fine on modern phones, but a `<canvas>` would be cheaper on low-end devices.
- **The screen clears while a place loads for the first time.** Places already seen come from a 10-minute client cache, so switching back is instant. For new ones I'd keep the previous place on screen with a loading indicator.
- **Logging is just `console`.** I'd use structured logs with request IDs.

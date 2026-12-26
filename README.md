# Weather Activity Ranker

Search for a city or town to see how good the next 7 days look for skiing, surfing, outdoor sightseeing and indoor sightseeing. It's a full weather app around that ranking, styled after the iPhone Weather app: saved places, current conditions, the next 24 hours, a 7-day forecast and detail tiles. On a desktop it switches to a sidebar layout with the same features.

## Running it

You need Node 22.18 or newer.

```bash
npm install
npm run dev
```

The app runs at http://localhost:5173 and the GraphQL API at http://localhost:4000/graphql.

```bash
npm test
npm run typecheck
```

**No API keys.** All weather data, from the current reading to the forecast and the waves behind the surfing score, comes from [Open-Meteo](https://open-meteo.com/), which is free and needs no key. `server/.env` is optional; the settings it can hold are listed under [Deploying](#deploying).

## Deploying

In production the server runs as one service: Express serves the built page, the API at `/graphql` and a `/healthz` check for the host. Keeping the page and the API on one origin means one URL to share and no CORS.

```bash
npm ci
npm run build
NODE_ENV=production npm start -w server
```

`NODE_ENV=production` keeps stack traces out of error responses. The included `render.yaml` sets this up on [Render](https://render.com/)'s free tier: in the Render dashboard choose **New → Blueprint**, pick this repository and apply. Pushes to `main` then redeploy automatically. A free Render service sleeps after 15 minutes without visitors, so the first visit after that takes up to a minute to wake it.

| Setting | Default | What it does |
| --- | --- | --- |
| `PORT` | `4000` | The port to listen on. Hosts set it themselves. |
| `RATE_LIMIT_PER_MINUTE` | `120` | API requests a minute per visitor. Raise it if many people share one address, such as an office or a mobile network. |
| `TRUST_PROXY` | `0` | How many proxies in front of the app to trust for the visitor's address. Render needs `2` (set in `render.yaml`); without it every visitor shares the proxy's limit, and with too few each request looks like a new visitor. Don't set it higher than the real number of proxies, or visitors could choose their own address. |
| `CORS_ORIGIN` | unset | Only needed if the page is hosted on another site: the origin allowed to call the API. |
| `VITE_API_URL` | `/graphql` | Build-time, for the client: the API's address when the page is hosted elsewhere. |

## Architecture

One repo, two npm workspaces, TypeScript throughout: `server` (Node, Express, Apollo Server) and `client` (React, Vite).

```text
React client ──GraphQL──▶ resolvers ──▶ PlaceService ──▶ WeatherProvider (cache → Open-Meteo)
                                            │
                                            ▼
                                      rankActivities ──▶ one scorer per activity
```

| Folder in `server/src` | What it does                                                                                                                                 |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `weather`              | Calls Open-Meteo and maps its responses to our own types (`Forecast`, `DayWeather`, `Condition`…). Caching is a wrapper around the provider. |
| `scoring`              | One pure function per activity: a day's weather in; a score, a short reason and a plain sentence out                                         |
| `ranking`              | Averages the daily scores and sorts the activities                                                                                           |
| `place`                | `PlaceService`, the only thing the GraphQL layer talks to                                                                                    |
| `graphql`              | Schema, resolvers, input checks and error messages                                                                                           |

| Folder in `client/src`    | What it does                                                                                                          |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `api`                     | The GraphQL queries (the selected place, a small one for list cards, and search suggestions) and their types          |
| `state`                   | Saved places and recent searches in `localStorage`, loading and caching a place, suggestions, and list-card summaries |
| `components`              | Everything on screen: the sky, hero, hourly, 7-day, activities, detail tiles, places list and toolbar                 |
| `sky.ts`, `skyPalette.ts` | Works out the scene (time of day plus weather) and its colours                                                        |
| `details.ts`, `format.ts` | Pure helpers for tile sentences, compass points, temperature colours and dates, kept out of the components            |

### Technical choices

- **Suggestions, then an exact id.** `searchPlaces(query)` returns up to six matches for a partial name, and `place(id:)` loads exactly the one picked, so London, Ontario is as easy to reach as London, England. `place(name:)` still works and takes the best match, for typing a name and pressing Enter.
- **One `place` query with field resolvers.** `place` itself only does the geocoding. `current`, `hourly`, `daily` and `activities` each load their own data when they're asked for, so a client that only wants search suggestions never loads a forecast. The forecast is cached and in-flight requests are shared, so asking for `current`, `hourly`, `daily` and `activities` together still costs one Open-Meteo call. There's a test that counts the calls.
- **The provider sits behind an interface.** Only `openMeteo.ts` knows what the API returns. WMO weather codes are mapped to one small `Condition` type, so the client never sees them.
- **A backup forecast.** Open-Meteo limits requests per address, and free hosts share theirs between apps, so it can refuse a quiet app. If `MET_USER_AGENT` is set, [MET Norway](https://www.met.no/en) supplies the forecast instead, and the page credits it. It has no snow depth, so skiing shows as not available rather than scoring 0.
- **One source for everything.** The current reading comes from the same Open-Meteo forecast response as the hourly and daily data, so there's no second API, key or quota to manage.
- **One retry for flaky upstreams.** Open-Meteo sometimes leaves a request hanging, so a timeout, network error or 5xx gets one more try with a longer timeout. A 4xx doesn't, because it won't change. Search suggestions get a second chance in the browser too: a failed request is retried once after a moment before "Suggestions aren't available" is shown.
- **Limits on what one client can ask for.** Every place costs Open-Meteo calls, and GraphQL aliases would let one request ask for hundreds. A validation rule refuses more than two top-level fields per request (fragments included), and each client address gets 120 requests a minute, which is plenty for typing in the search box. Many people can share one address (an office, a mobile network), so the limit is set with `RATE_LIMIT_PER_MINUTE` in `server/.env`; per-session limits would be the next step. Both protect Open-Meteo's fair-use allowance, which every user shares.
- **Fallbacks rather than failures.** If the marine API fails, surfing shows as "not available" and the other three are still ranked.
- **Scorers are separate and pure.** They need no network or mocks to test, and each can change without touching the others. A new activity needs a scorer, an entry in `scoring/index.ts`, a value in the GraphQL enum and a label in the client.
- **Ranking happens on the server.** Any other client gets the same results.
- **"Not available" is different from 0.** A city with no wave data shows surfing as not available. A score of 0 means we have the data and conditions are bad.
- **No GraphQL client library.** The UI sends one query, so a small `fetch` function is enough. I'd bring in Apollo Client or urql with generated types once there were more queries.
- **Errors are logged by host only**, never by full URL, so query strings don't end up in logs or error messages.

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
- **Celsius or Fahrenheit.** A °C / °F switch sits in the list header. Everything is stored and scored in Celsius and only converted for display (before rounding, so 24.4 °C shows as 76 °F). Celsius is the default; a switch to °F is kept in `localStorage`.
- **Saved places.** Search adds a place to your list (only after the API confirms it exists), and the list is kept in `localStorage`. Each card shows the place's local time, condition, temperature and high and low, on its own sky colours. Edit mode removes places. On a phone you swipe left and right between places, or tap the page dots in the bottom toolbar. The menu button in the top-left slides the list in from the left and turns into an X to close it; tapping beside the list closes it too.
- **Hero.** City, a big thin temperature, condition, "H: L:" and the week's verdict in the centre. Once it scrolls away, a compact "Tokyo · 6° | Fog" header stays pinned under a frosted strip.
- **Hourly forecast.** A summary line ("Rain expected around 15:00. Wind gusts are up to 45 km/h."), then the next 24 hours with rain chance under the icons. Sunrise and sunset are slotted in where they fall.
- **7-day forecast.** Each day's low-to-high bar sits on one scale for the week and is coloured by temperature, from blue to red. Today's bar has a dot for the current temperature.
- **Detail tiles.** Compact tiles, sized to their content and matched in height across a row, each with a value, a small graphic and a sentence: UV index with a scale and "use sun protection until…", a sunset tile with the sun on a day-long curve, wind with a compass, precipitation with a bar per day of the week, feels like against the actual temperature on today's range, humidity on a segmented meter with the dew point, visibility on a fog-to-clear scale, and a pressure gauge.
- **What the week is good for comes first**, because it's the point of the app. A verdict pill in the hero ("Great week for surfing", or "Best spent indoors this week" when indoor sightseeing wins) links down to it. It's the first card, brighter than the rest and full width on desktop. The verdict isn't repeated in the card. The best activity gets large type, a score ring and its day-by-day scores with the best day highlighted. The other activities follow in ranked order, and each one opens to show its days.
- **What to do each day says it in words.** The ranking's scores and bars suit people who like to compare. The card below it gives one suggestion a day in plain sentences, with no numbers to interpret. The sentences come from the same scorers as the scores, so the two can't disagree about the weather. Indoor sightseeing scores at least 50 on any day, so here it's only suggested when nothing outside is great: a good day for skiing shouldn't say "visit a museum". Activities that don't work all week are mentioned once at the end.
- **Backgrounds.** Apple's own Weather backgrounds are its artwork and can't be reused, so the sky here imitates their style rather than copying them. Clouds stay where they are, with only a slight sway, while rain and snow fall and lightning flashes.
- **The sky shows both the weather and the time of day.** `sky.ts` works out dawn, day, dusk or night from the place's own clock and today's sunrise and sunset, then combines that with the current condition. It gets deep gradients, clouds painted from layered noise (`clouds.ts`) with lit tops and shaded undersides, drifting in two layers, rain in depth with drops landing on the "glass", out-of-focus snowflakes, stars and a moon at night, a low warm sun at dawn and dusk, and lightning that lights the clouds. The scene logic is a pure function with tests; `SkyBackdrop` only draws it. Animations stop if the device asks for reduced motion.
- **Weather stays current while the page is open.** The selected place and the list cards are checked every minute and when you come back to the tab, and reloaded once they're 10 minutes old; the server keeps forecasts for 10 minutes too, so a reload gets new data and "Today" moves on within about 20 minutes of the place's midnight. The reload happens behind the current page (the weather, or an error, which retries quietly) and leaves it as it was if it fails.
- **The phone drawer behaves like a dialog.** Opening it moves focus inside, Escape closes it (the first Escape only clears the search box), the page behind can't be reached by keyboard or screen reader, and closing it returns focus to the menu button.
- **Local time comes from the place, not the browser.** The API returns the place's UTC offset, so Tokyo shows Tokyo's evening sky wherever you are, and the clock ticks once a minute.
- **Desktop has the same features in a different layout**, like the Mac and iPad app: the list becomes a permanent sidebar, the hero sits above a four-column grid, the 7-day list and the activities sit side by side, and the tiles fill in below. The toolbar and swiping are phone-only. This is all CSS, with one set of components.
- **Two queries, sized to the screen.** List cards use a small summary query (location, current reading, today's high and low), so the server's field resolvers skip the hourly data and the ranking for them.
- **Readings are kept consistent.** Open-Meteo's 15-minute live reading can fall just outside its hourly-based daily range, so today's high and low are stretched to include the live temperature, and gusts are never shown below the wind speed.
- Weather icons and tile graphics are inline SVG, and the sky is CSS, so there's no icon library or image assets.
- **Previewing skies:** the real weather rarely shows every scene, so in dev you can force one with `?sky=CONDITION:phase`, e.g. http://localhost:5173/?sky=RAIN:night or `?sky=SNOW:dawn`. Production builds ignore it.

### Scaling

Forecasts (including the current reading) are cached in memory for 10 minutes, and locations and search suggestions for 24 hours, and identical requests at the same moment share one upstream call. The rate limit and these caches live in memory, so they're per instance. With several server instances I'd move both to Redis behind the same interfaces. Behind a host's proxy the visitor's address comes from the forwarded header, trusting only as many proxies as `TRUST_PROXY` says.

## Working with AI

AI was part of my development workflow on this project. I used it to explore technical approaches, work through implementation challenges, review parts of the codebase and move through tasks more efficiently. I treated its suggestions as input to the engineering process, not as decisions that should be accepted without thought.

I used it across a few areas:

- **Architecture and design.** I used AI to explore ways to organise the weather provider, place service, GraphQL API and scoring logic. I considered the suggested structure against the requirements and chose an approach that keeps provider-specific code separate from the rest of the application and makes the scoring logic easier to test.
- **Implementation.** I used AI to assist with implementation across the GraphQL API, weather integration, activity-scoring logic and React interface. I provided direction, reviewed the results and refined the behaviour as the application took shape.
- **Testing.** I used it to help develop and refine unit and integration tests for the scoring functions, API, cache, rate limiter and UI.
- **Debugging and review.** I used it to help investigate issues and review the code for possible problems with correctness, security, performance and time handling. I treated review findings as things to check, rather than assuming every finding was necessarily a defect.

A few decisions and issues from the project show how I used it:

- **Temperature units.** An early approach inferred Fahrenheit from the browser's region. I preferred predictable behaviour, so I changed the approach to Celsius by default, with the user's choice saved in `localStorage`.
- **Interface refinement.** I checked the running application at phone and desktop sizes and used what I saw to guide changes to detail-tile spacing, menu placement, drawer behaviour and the search dropdown. A component can look fine in isolation and still not work well as part of the full interface.
- **Code reviews.** I had the codebase reviewed twice. The reviews raised issues involving place switching, stale search suggestions, cache handling, GraphQL request fan-out and the refresh interval. I directed the follow-up fixes and made sure regression tests covered them. For the refresh issue, I made sure the new test was confirmed to fail against the previous implementation.
- **Upstream failures.** When search suggestions stopped appearing, I had the server logs checked. They showed DNS failures and timeouts when reaching Open-Meteo. That pointed to an upstream connectivity problem rather than a reason to rewrite the application, so the fix was a retry for transient failures.

AI can produce a solution that looks convincing but still misses an edge case or makes an assumption that does not hold. I used the requirements, the running application, tests and logs to assess whether a suggestion was suitable. I remained responsible for the direction of the work, the technical decisions and the behaviour of the finished application.

The tests, type checks and production build pass. Automated tests use sample weather responses rather than live API calls; I checked behaviour against the live APIs separately.

## Omissions and trade-offs

**On scope.** I prioritised the ranking core first: the scorers, the ranking, the GraphQL API and their tests. It's independent of the UI, and the weather-app interface around it is polish on top; nothing in the ranking depends on it, so the interface could be cut back without touching the core.

| Left out                                                        | Why                                                                                                                                                                                       | What I'd do next                                                                                                                      |
| --------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Checking for actual ski slopes or surf beaches                  | Open-Meteo only provides weather, so a snowy city with no slopes can still score for skiing                                                                                               | Add a places data source and use it to filter activities                                                                              |
| Current location, air quality, moon phase, weather alerts, maps | Each needs another API or browser permission, for little gain against the brief                                                                                                           | Add them as extra fields on `Place`; the field resolvers make that cheap                                                              |
| Reordering saved places, and the swipe animation between them   | The swipe switches places but doesn't slide; reordering needs drag and drop                                                                                                               | A small carousel with pointer events, and drag handles in edit mode                                                                   |
| Tests against the live APIs                                     | Slow and unreliable in a normal test run                                                                                                                                                  | A small scheduled check that the response formats haven't changed                                                                     |
| Imperial units beyond temperature                               | Temperature has a °C/°F switch, but wind (km/h), rain (mm), visibility (km) and pressure (hPa) are metric only; temperature was the request, and the rest is more display code than logic | Turn the switch into Metric/Imperial and convert those four for display, the same way temperature is: data stays metric on the server |
| Login, database, deployment                                     | Not needed to show the core idea                                                                                                                                                          | Add when there's something to save or host                                                                                            |

Shortcuts taken:

- **Client types are written by hand** to match the schema. I'd generate them with GraphQL Code Generator.
- **API responses are only lightly checked.** I'd validate them with a schema library such as Zod, so a format change in Open-Meteo's responses fails clearly instead of producing odd values.
- **Scoring uses daily figures**, so a wet night counts the same as a wet afternoon. The hourly data is already there, so I'd score daylight hours only.
- **Suggestions don't tell apart places with the same name in the same region.** The geocoder has a district field that would separate the three Butterwicks in England, but they're rare enough that I left it out.
- **Rain and snow are a few hundred animated DOM elements.** That's fine on modern phones, but a `<canvas>` would be cheaper on low-end devices.
- **The screen clears while a place loads for the first time.** Places already seen come from a 10-minute client cache, so switching back is instant. For new ones I'd keep the previous place on screen with a loading indicator.
- **Logging is just `console`.** I'd use structured logs with request IDs.

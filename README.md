# Weather Activity Ranker

Type in a city or town and see how good the next 7 days look for skiing, surfing, outdoor sightseeing and indoor sightseeing, based on [Open-Meteo](https://open-meteo.com/) forecasts.

## Running it

You need Node 22.18 or newer. No API key is needed.

```bash
npm install
npm run dev
```

The app runs at http://localhost:5173 and the GraphQL API at http://localhost:4000.

```bash
npm test
npm run typecheck
```

## Architecture

One repo, two npm workspaces, TypeScript throughout: `server` (Node, Apollo Server) and `client` (React, Vite).

```
React client → GraphQL resolver → RankingService → WeatherProvider (cache → Open-Meteo)
                                        ↓
                                 activity scorers
```

| Folder in `server/src` | What it does |
| --- | --- |
| `weather` | Calls Open-Meteo and converts its responses into our own `DayWeather` type |
| `scoring` | One pure function per activity: a day's weather in, a score and a reason out |
| `ranking` | Averages the daily scores and sorts the activities |
| `graphql` | Schema, input checks and error messages |

### Technical choices

- **Scorers are separate and pure.** They need no network or mocks to test, and one can change without touching the others. A new activity needs a scorer, an entry in `scoring/index.ts`, a value in the GraphQL enum and a label in the client.
- **Only one file knows about Open-Meteo.** Everything else uses the `WeatherProvider` interface, so changing the weather source wouldn't affect scoring.
- **Ranking happens on the server.** Any other client would get the same results.
- **"Not available" is different from 0.** A city with no wave data shows surfing as not available. A score of 0 means we have the data and conditions are bad.
- **Wave data is optional.** If the marine API fails, the other three activities are still ranked.
- **No GraphQL client library.** The UI sends one query, so a small `fetch` function is enough. I'd bring in Apollo Client with generated types once there were more.

### How scoring works

Each day gets 0 to 100 per activity, and the overall rank uses the 7-day average.

- **Skiing:** snow cover and wind matter most, then fresh snow and cold.
- **Surfing:** wave height first, then wave period, wind and temperature.
- **Outdoor sightseeing:** rain and extreme temperatures count heavily against a day. Sun and light wind help.
- **Indoor sightseeing:** 50 to 90, rising as the weather outside gets worse.

The thresholds are sensible guesses, not values checked with skiers or surfers.

### Scaling

Forecasts are cached in memory for 30 minutes and locations for 24 hours, and identical requests at the same moment share one upstream call. With several server instances I'd move that cache to Redis, behind the same `WeatherProvider` interface, and add rate limiting.

## How AI assisted

I used an AI coding assistant heavily on this project. It proposed the architecture, the scoring approach and the trade-offs from the test brief, and I agreed to them. It then wrote the code, the tests and the first draft of this README.

The tests, type checks and build pass. They use sample weather responses, not live ones.

## Omissions and trade-offs

| Left out | Why | What I'd do next |
| --- | --- | --- |
| Checking for actual ski slopes or surf beaches | Open-Meteo only provides weather, so a snowy city with no slopes can still score for skiing | Add a places data source and use it to filter activities |
| Choosing between places with the same name | The top match is used, and its region and country are shown | Add a search-as-you-type list of matches |
| Tests against the live API | They would be slow and unreliable in a normal test run | A small scheduled check that the response format hasn't changed |
| Login, database, deployment | Not needed to show the core idea | Add when there's something to save or host |

Shortcuts taken:

- **Client types are written by hand** to match the schema. I'd generate them with GraphQL Code Generator.
- **API responses are only lightly checked.** I'd validate them with a schema library such as Zod.
- **Scoring uses daily figures**, so a wet night counts the same as a wet afternoon. I'd use daylight hours only.
- **Logging is just `console`.** I'd use structured logs with request IDs.

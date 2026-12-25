import { useEffect, useState } from "react";
import { ActivitiesCard } from "./components/ActivitiesCard.tsx";
import { CurrentHero } from "./components/CurrentHero.tsx";
import { DailyCard } from "./components/DailyCard.tsx";
import { DetailsGrid } from "./components/DetailsGrid.tsx";
import { HourlyCard } from "./components/HourlyCard.tsx";
import { PinIcon, SearchIcon } from "./components/Icons.tsx";
import { SearchForm } from "./components/SearchForm.tsx";
import { SkyBackdrop } from "./components/SkyBackdrop.tsx";
import { SunArc } from "./components/SunArc.tsx";
import { hasSunriseAndSunset, phaseOf, sceneFor } from "./sky.ts";
import { useLocalClock } from "./useLocalClock.ts";
import { usePlace } from "./usePlace.ts";

/**
 * Dev only: ?sky=RAIN:night shows any condition at any time of day, since the
 * real weather rarely offers them all at once. Ignored in production builds.
 */
function previewScene() {
  if (!import.meta.env.DEV) return null;
  const [condition, phase] = (new URLSearchParams(location.search).get("sky") ?? "").split(":");
  const conditions = ["CLEAR", "PARTLY_CLOUDY", "CLOUDY", "FOG", "DRIZZLE", "RAIN", "SNOW", "THUNDERSTORM"] as const;
  const phases = ["dawn", "day", "dusk", "night"] as const;
  const c = conditions.find((x) => x === condition?.toUpperCase());
  const p = phases.find((x) => x === phase);
  return c && p ? sceneFor(c, p) : null;
}

export function App() {
  const { state, search } = usePlace();
  const [searching, setSearching] = useState(false);
  const place = state.status === "success" ? state.place : null;

  // Close the search bar once a search has gone through.
  useEffect(() => {
    if (state.status === "success") setSearching(false);
  }, [state]);

  const showSearch = searching || !place;

  // The background shows the place's weather and its own time of day.
  const localMinutes = useLocalClock(place?.utcOffsetSeconds);
  const today = place?.daily[0];
  const phase =
    place && localMinutes !== null
      ? phaseOf(localMinutes, today?.sunrise, today?.sunset, place.current.isDay)
      : "day";
  const scene = previewScene() ?? sceneFor(place?.current.condition ?? "CLEAR", phase);

  return (
    <>
      <SkyBackdrop scene={scene} />
      <div className="app">
        <header className="top-bar">
          {place && (
            <h1 className="place-name">
              <PinIcon />
              {place.location.name}
            </h1>
          )}
          {place && (
            <button
              type="button"
              className="icon-button"
              aria-label={searching ? "Close search" : "Search for another place"}
              aria-expanded={searching}
              onClick={() => setSearching((open) => !open)}
            >
              <SearchIcon />
            </button>
          )}
        </header>

        {showSearch && (
          <SearchForm onSearch={search} loading={state.status === "loading"} autoFocus={searching} />
        )}

        <main aria-live="polite" aria-busy={state.status === "loading"}>
          {state.status === "idle" && (
            <section className="welcome">
              <h1>What's the week good for?</h1>
              <p>Search a city or town to see its forecast and how the next 7 days look for skiing, surfing and sightseeing.</p>
            </section>
          )}
          {state.status === "loading" && (
            <p className="status">
              <span className="spinner" aria-hidden="true" /> Checking the forecast for {state.city}…
            </p>
          )}
          {state.status === "notFound" && (
            <p className="status">No place found called "{state.city}". Check the spelling?</p>
          )}
          {state.status === "error" && <p className="status error">{state.message}</p>}
          {place && (
            <>
              <CurrentHero place={place} localMinutes={localMinutes} />
              <HourlyCard hours={place.hourly} />
              <ActivitiesCard activities={place.activities} />
              <DailyCard days={place.daily} />
              <DetailsGrid place={place} />
              {today && hasSunriseAndSunset(today.sunrise, today.sunset) && localMinutes !== null && (
                <SunArc
                  sunrise={today.sunrise}
                  sunset={today.sunset!}
                  nextSunrise={place.daily[1]?.sunrise ?? null}
                  now={localMinutes}
                />
              )}
            </>
          )}
        </main>

        <footer>
          Forecast by <a href="https://open-meteo.com/">Open-Meteo.com</a>
          {place?.current.source === "OpenWeather" && (
            <>
              {" "}
              · Current conditions by <a href="https://openweathermap.org/">OpenWeather</a>
            </>
          )}
        </footer>
      </div>
    </>
  );
}

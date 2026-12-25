import { useCallback, useEffect, useRef, useState, type TouchEvent } from "react";
import type { Place, PlaceLocation } from "./api/place.ts";
import { BottomBar } from "./components/BottomBar.tsx";
import { LocationsPanel } from "./components/LocationsPanel.tsx";
import { MenuButton } from "./components/MenuButton.tsx";
import { SkyBackdrop } from "./components/SkyBackdrop.tsx";
import { WeatherSkeleton } from "./components/WeatherSkeleton.tsx";
import { WeatherView } from "./components/WeatherView.tsx";
import { phaseOf, sceneFor } from "./sky.ts";
import { addRecent, clearRecent, loadRecent } from "./state/recentSearches.ts";
import { labelFor, refOf, useSavedPlaces } from "./state/savedPlaces.ts";
import { usePlace } from "./state/usePlace.ts";
import { UnitsProvider } from "./state/units.tsx";
import { useMediaQuery } from "./state/useMediaQuery.ts";
import { useSearch } from "./state/useSearch.ts";
import { useLocalClock } from "./useLocalClock.ts";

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

const SWIPE_PX = 60;
const DRAWER_ID = "saved-places";
/** Matches the CSS breakpoint below which the list is a drawer rather than a sidebar. */
const PHONE_QUERY = "(max-width: 899px)";

export function App() {
  const saved = useSavedPlaces();
  const { add, select } = saved;
  const [listOpen, setListOpen] = useState(saved.places.length === 0);
  const state = usePlace(saved.selected ? refOf(saved.selected) : null);
  const place = state.status === "success" ? state.place : null;
  const [recent, setRecent] = useState(loadRecent);

  const onFound = useCallback(
    ({ location }: Place) => {
      add({
        label: labelFor(location),
        ...(location.id ? { id: location.id } : { query: location.name }),
      });
      setListOpen(false);
    },
    [add],
  );
  const { status: searchStatus, open: openPlace } = useSearch(onFound);

  const onPick = (picked: PlaceLocation) => {
    setRecent(addRecent(picked));
    void openPlace(picked.id ? { id: picked.id } : { name: picked.name }, picked.name);
  };

  // With nothing saved there's nothing to show but the list.
  useEffect(() => {
    if (saved.places.length === 0) setListOpen(true);
  }, [saved.places.length]);

  // On a phone the open list covers the page like a dialog: focus moves into it,
  // Escape closes it, the page behind can't be reached, and closing it puts
  // focus back on the menu button.
  const isPhone = useMediaQuery(PHONE_QUERY);
  const drawerOpen = isPhone && listOpen && saved.places.length > 0;
  const menuButton = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(drawerOpen);
  useEffect(() => {
    const drawer = document.getElementById(DRAWER_ID);
    if (drawerOpen && !wasOpen.current) drawer?.focus();
    if (!drawerOpen && wasOpen.current && (drawer?.contains(document.activeElement) || document.activeElement === document.body)) {
      menuButton.current?.focus();
    }
    wasOpen.current = drawerOpen;
  }, [drawerOpen]);
  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setListOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [drawerOpen]);

  // Start each place at the top, like turning a page.
  useEffect(() => {
    window.scrollTo?.({ top: 0 });
  }, [saved.selectedIndex]);

  // The background shows the place's weather and its own time of day.
  const localMinutes = useLocalClock(place?.utcOffsetSeconds);
  const today = place?.daily[0];
  const phase =
    place && localMinutes !== null
      ? phaseOf(localMinutes, today?.sunrise, today?.sunset, place.current.isDay)
      : "day";
  const scene = previewScene() ?? sceneFor(place?.current.condition ?? "CLEAR", phase);

  // Swipe left and right between saved places, as on the phone.
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const onTouchStart = (event: TouchEvent) => {
    const touch = event.touches[0];
    // Sideways scrollers (the hourly forecast) mark themselves, so scrolling them stays a scroll.
    const inScroller = event.target instanceof Element && event.target.closest("[data-no-swipe]");
    touchStart.current = touch && !inScroller ? { x: touch.clientX, y: touch.clientY } : null;
  };
  const onTouchEnd = (event: TouchEvent) => {
    const start = touchStart.current;
    const touch = event.changedTouches[0];
    touchStart.current = null;
    if (!start || !touch) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) < SWIPE_PX || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    select(saved.selectedIndex + (dx < 0 ? 1 : -1));
  };

  return (
    <UnitsProvider>
      <SkyBackdrop scene={scene} />
      {/* First in the page, so Tab goes from the button into the drawer it opens.
          With nothing saved the list is all there is, so there's nothing to toggle. */}
      {saved.places.length > 0 && (
        <MenuButton
          ref={menuButton}
          open={listOpen}
          controls={DRAWER_ID}
          onToggle={() => setListOpen((open) => !open)}
        />
      )}
      <div className="layout">
        {saved.places.length > 0 && listOpen && (
          // Tapping beside the drawer closes it. Phone only; it's hidden on desktop.
          // Inside .layout so it stacks under the drawer, which .layout's z-index contains.
          <div className="scrim" aria-hidden="true" onClick={() => setListOpen(false)} />
        )}
        <LocationsPanel
          id={DRAWER_ID}
          places={saved.places}
          selectedIndex={saved.selectedIndex}
          open={listOpen}
          search={searchStatus}
          recent={recent}
          onPick={onPick}
          onSubmitText={(text) => void openPlace({ name: text }, text)}
          onClearRecent={() => setRecent(clearRecent())}
          onSelect={select}
          onRemove={saved.remove}
          onClose={() => setListOpen(false)}
        />

        <main
          className="weather"
          inert={drawerOpen}
          aria-live="polite"
          aria-busy={state.status === "loading"}
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
        >
          {state.status === "idle" && (
            <section className="welcome">
              <h1>What's the week good for?</h1>
              <p>
                Add a city or town to see its forecast and how the next 7 days look for skiing, surfing and
                sightseeing.
              </p>
            </section>
          )}
          {state.status === "loading" && (
            <>
              <p className="visually-hidden">Checking the forecast…</p>
              <WeatherSkeleton />
            </>
          )}
          {state.status === "notFound" && <p className="status">That place can't be found any more.</p>}
          {state.status === "error" && <p className="status error">{state.message}</p>}
          {place && <WeatherView place={place} localMinutes={localMinutes} />}
        </main>
      </div>

      {saved.places.length > 0 && !listOpen && (
        <BottomBar places={saved.places} selectedIndex={saved.selectedIndex} onSelect={select} />
      )}
    </UnitsProvider>
  );
}

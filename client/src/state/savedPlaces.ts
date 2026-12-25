import { useCallback, useEffect, useState } from "react";

export interface SavedPlace {
  /** What to send to the API to load it again. */
  query: string;
  /** "Cape Town, South Africa", used to spot duplicates and as a React key. */
  label: string;
}

const STORAGE_KEY = "weather-activity-ranker:places";

function load(): { places: SavedPlace[]; selected: number } {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    if (Array.isArray(stored?.places)) {
      const places = stored.places.filter(
        (p: unknown): p is SavedPlace =>
          typeof (p as SavedPlace)?.query === "string" && typeof (p as SavedPlace)?.label === "string",
      );
      const selected = Math.min(Math.max(Number(stored.selected) || 0, 0), Math.max(places.length - 1, 0));
      return { places, selected };
    }
  } catch {
    // Unreadable storage just means starting fresh.
  }
  return { places: [], selected: 0 };
}

/** The user's list of places, like the locations list on a phone, kept between visits. */
export function useSavedPlaces() {
  const [state, setState] = useState(load);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state]);

  const add = useCallback((place: SavedPlace) => {
    setState(({ places }) => {
      const existing = places.findIndex((p) => p.label === place.label);
      if (existing >= 0) return { places, selected: existing };
      return { places: [...places, place], selected: places.length };
    });
  }, []);

  const remove = useCallback((label: string) => {
    setState(({ places, selected }) => {
      const index = places.findIndex((p) => p.label === label);
      if (index < 0) return { places, selected };
      const next = places.filter((_, i) => i !== index);
      const stillSelected = index < selected ? selected - 1 : selected;
      return { places: next, selected: Math.min(stillSelected, Math.max(next.length - 1, 0)) };
    });
  }, []);

  const select = useCallback((index: number) => {
    setState(({ places }) => ({ places, selected: Math.min(Math.max(index, 0), Math.max(places.length - 1, 0)) }));
  }, []);

  return {
    places: state.places,
    selectedIndex: state.selected,
    selected: state.places[state.selected] ?? null,
    add,
    remove,
    select,
  };
}

export function labelFor(location: { name: string; region: string | null; country: string | null }): string {
  return [location.name, location.country].filter(Boolean).join(", ");
}

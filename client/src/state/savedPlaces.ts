import { useCallback, useEffect, useState } from "react";
import type { PlaceRef } from "../api/place.ts";

export interface SavedPlace {
  /** "Cape Town, South Africa", used to spot duplicates and as a React key. */
  label: string;
  /** The geocoder's id, which loads exactly this place. Older entries may not have one. */
  id?: string;
  /** A name to look up, for entries saved without an id. */
  query?: string;
}

export function refOf(place: SavedPlace): PlaceRef {
  return place.id ? { id: place.id } : { name: place.query ?? place.label };
}

/** A stable string for caches and effect dependencies. */
export function keyOf(ref: PlaceRef): string {
  return "id" in ref ? `id:${ref.id}` : `name:${ref.name.toLowerCase()}`;
}

const STORAGE_KEY = "weather-activity-ranker:places";

function load(): { places: SavedPlace[]; selected: number } {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    if (Array.isArray(stored?.places)) {
      const places = stored.places.filter(
        (p: unknown): p is SavedPlace =>
          typeof (p as SavedPlace)?.label === "string" &&
          (typeof (p as SavedPlace).id === "string" || typeof (p as SavedPlace).query === "string"),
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
  // The region keeps London, England and London, Ontario apart.
  return [location.name, location.region, location.country].filter(Boolean).join(", ");
}

import { useEffect, useRef, useState } from "react";
import { fetchPlace, type Place, type PlaceRef } from "../api/place.ts";
import { keyOf } from "./savedPlaces.ts";
import { FRESH_FOR_MS, useRefreshTick } from "./useRefreshTick.ts";

export type PlaceState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "notFound" }
  | { status: "error"; message: string }
  | { status: "success"; place: Place };

/**
 * Recently loaded places, so swiping back to one is instant. The server caches
 * too, but this saves the round trip.
 */
const cache = new Map<string, { place: Place; at: number }>();

export function rememberPlace(ref: PlaceRef, place: Place) {
  const entry = { place, at: Date.now() };
  cache.set(keyOf(ref), entry);
  // A name search can be found again by its id, too.
  if (place.location.id) cache.set(keyOf({ id: place.location.id }), entry);
}

/** For tests, which share this module between cases. */
export function forgetPlaces() {
  cache.clear();
}

/**
 * The selected place's weather. It reloads when it goes stale (every 10 minutes,
 * or on coming back to the tab); a reload keeps the current page on screen and
 * swaps it when the new data arrives, and keeps it if the reload fails.
 */
export function usePlace(ref: PlaceRef | null): PlaceState {
  const [state, setState] = useState<PlaceState>({ status: "idle" });
  const key = ref ? keyOf(ref) : null;
  const tick = useRefreshTick();
  // Which place is on screen, so a reload of the same one can happen in the background.
  const shown = useRef<string | null>(null);

  useEffect(() => {
    if (!ref || !key) {
      shown.current = null;
      setState({ status: "idle" });
      return;
    }
    const cached = cache.get(key);
    if (cached && Date.now() - cached.at < FRESH_FOR_MS) {
      shown.current = key;
      setState({ status: "success", place: cached.place });
      return;
    }
    const inBackground = shown.current === key;
    // Cancel on change, so a slow old answer can't replace a newer one.
    const controller = new AbortController();
    if (!inBackground) setState({ status: "loading" });
    fetchPlace(ref, controller.signal)
      .then((place) => {
        if (controller.signal.aborted) return;
        if (!place) {
          shown.current = null;
          return setState({ status: "notFound" });
        }
        rememberPlace(ref, place);
        shown.current = key;
        setState({ status: "success", place });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted || inBackground) return;
        setState({ status: "error", message: error instanceof Error ? error.message : "Something went wrong." });
      });
    return () => controller.abort();
    // The key captures everything about ref that matters, so ref itself is left out.
  }, [key, tick]);

  return state;
}

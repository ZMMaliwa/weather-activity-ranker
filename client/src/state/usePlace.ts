import { useEffect, useState } from "react";
import { fetchPlace, type Place } from "../api/place.ts";

export type PlaceState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "notFound" }
  | { status: "error"; message: string }
  | { status: "success"; place: Place };

const FRESH_FOR_MS = 10 * 60 * 1000;

/**
 * Recently loaded places, so swiping back to one is instant. The server caches
 * too, but this saves the round trip.
 */
const cache = new Map<string, { place: Place; at: number }>();

export function rememberPlace(query: string, place: Place) {
  cache.set(query, { place, at: Date.now() });
}

/** For tests, which share this module between cases. */
export function forgetPlaces() {
  cache.clear();
}

export function usePlace(query: string | null): PlaceState {
  const [state, setState] = useState<PlaceState>({ status: "idle" });

  useEffect(() => {
    if (!query) {
      setState({ status: "idle" });
      return;
    }
    const cached = cache.get(query);
    if (cached && Date.now() - cached.at < FRESH_FOR_MS) {
      setState({ status: "success", place: cached.place });
      return;
    }
    // Cancel on change, so a slow old answer can't replace a newer one.
    const controller = new AbortController();
    setState({ status: "loading" });
    fetchPlace(query, controller.signal)
      .then((place) => {
        if (controller.signal.aborted) return;
        if (!place) return setState({ status: "notFound" });
        rememberPlace(query, place);
        setState({ status: "success", place });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setState({ status: "error", message: error instanceof Error ? error.message : "Something went wrong." });
      });
    return () => controller.abort();
  }, [query]);

  return state;
}

import { useEffect, useState } from "react";
import { fetchPlace, type Place, type PlaceRef } from "../api/place.ts";
import { keyOf } from "./savedPlaces.ts";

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

export function usePlace(ref: PlaceRef | null): PlaceState {
  const [state, setState] = useState<PlaceState>({ status: "idle" });
  const key = ref ? keyOf(ref) : null;

  useEffect(() => {
    if (!ref || !key) {
      setState({ status: "idle" });
      return;
    }
    const cached = cache.get(key);
    if (cached && Date.now() - cached.at < FRESH_FOR_MS) {
      setState({ status: "success", place: cached.place });
      return;
    }
    // Cancel on change, so a slow old answer can't replace a newer one.
    const controller = new AbortController();
    setState({ status: "loading" });
    fetchPlace(ref, controller.signal)
      .then((place) => {
        if (controller.signal.aborted) return;
        if (!place) return setState({ status: "notFound" });
        rememberPlace(ref, place);
        setState({ status: "success", place });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setState({ status: "error", message: error instanceof Error ? error.message : "Something went wrong." });
      });
    return () => controller.abort();
    // The key captures everything about ref that matters, so ref itself is left out.
  }, [key]);

  return state;
}

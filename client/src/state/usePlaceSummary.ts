import { useEffect, useState } from "react";
import { fetchPlaceSummary, type PlaceRef, type PlaceSummary } from "../api/place.ts";
import { keyOf } from "./savedPlaces.ts";
import { FRESH_FOR_MS, useRefreshTick } from "./useRefreshTick.ts";

/** Shared between cards for the same place; each entry is reloaded once it's stale. */
const summaries = new Map<string, { pending: Promise<PlaceSummary | null>; at: number }>();

/**
 * Loads the little bit each card in the locations list shows, and reloads it
 * on the same schedule as the main view so the two agree. A failed load leaves
 * the card as it was (blank the first time).
 */
export function usePlaceSummary(ref: PlaceRef): PlaceSummary | null {
  const [summary, setSummary] = useState<PlaceSummary | null>(null);
  const key = keyOf(ref);
  const tick = useRefreshTick();
  useEffect(() => {
    let live = true;
    let entry = summaries.get(key);
    if (!entry || Date.now() - entry.at >= FRESH_FOR_MS) {
      const pending = fetchPlaceSummary(ref).catch(() => {
        summaries.delete(key);
        return null;
      });
      entry = { pending, at: Date.now() };
      summaries.set(key, entry);
    }
    entry.pending.then((result) => live && result && setSummary(result));
    return () => {
      live = false;
    };
    // The key captures everything about ref that matters, so ref itself is left out.
  }, [key, tick]);
  return summary;
}

export function forgetSummaries() {
  summaries.clear();
}

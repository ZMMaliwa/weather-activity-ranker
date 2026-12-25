import { useEffect, useState } from "react";
import { fetchPlaceSummary, type PlaceRef, type PlaceSummary } from "../api/place.ts";
import { keyOf } from "./savedPlaces.ts";

const summaries = new Map<string, Promise<PlaceSummary | null>>();

/** Loads the little bit each card in the locations list shows. Failures just leave the card blank. */
export function usePlaceSummary(ref: PlaceRef): PlaceSummary | null {
  const [summary, setSummary] = useState<PlaceSummary | null>(null);
  const key = keyOf(ref);
  useEffect(() => {
    let live = true;
    let pending = summaries.get(key);
    if (!pending) {
      pending = fetchPlaceSummary(ref).catch(() => {
        summaries.delete(key);
        return null;
      });
      summaries.set(key, pending);
    }
    pending.then((result) => live && setSummary(result));
    return () => {
      live = false;
    };
  }, [key]);
  return summary;
}

export function forgetSummaries() {
  summaries.clear();
}

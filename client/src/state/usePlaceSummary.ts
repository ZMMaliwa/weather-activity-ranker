import { useEffect, useState } from "react";
import { fetchPlaceSummary, type PlaceSummary } from "../api/place.ts";

const summaries = new Map<string, Promise<PlaceSummary | null>>();

/** Loads the little bit each card in the locations list shows. Failures just leave the card blank. */
export function usePlaceSummary(query: string): PlaceSummary | null {
  const [summary, setSummary] = useState<PlaceSummary | null>(null);
  useEffect(() => {
    let live = true;
    let pending = summaries.get(query);
    if (!pending) {
      pending = fetchPlaceSummary(query).catch(() => {
        summaries.delete(query);
        return null;
      });
      summaries.set(query, pending);
    }
    pending.then((result) => live && setSummary(result));
    return () => {
      live = false;
    };
  }, [query]);
  return summary;
}

export function forgetSummaries() {
  summaries.clear();
}

import { useEffect, useState } from "react";
import { searchPlaces, type PlaceLocation } from "../api/place.ts";

const DEBOUNCE_MS = 180;
const MIN_LENGTH = 2;

export type SuggestionState =
  | { status: "idle" }
  | { status: "loading"; previous: PlaceLocation[] }
  | { status: "ready"; results: PlaceLocation[] }
  | { status: "error" };

/**
 * Suggestions for what's typed so far. Waits for a short pause in typing, and
 * cancels the request for older text so answers can't arrive out of order.
 * The previous results stay on screen while new ones load, to avoid flicker.
 */
export function useSuggestions(text: string): SuggestionState {
  const [state, setState] = useState<SuggestionState>({ status: "idle" });
  const query = text.trim();

  useEffect(() => {
    if (query.length < MIN_LENGTH) {
      setState({ status: "idle" });
      return;
    }
    setState((current) => ({
      status: "loading",
      previous: current.status === "ready" ? current.results : current.status === "loading" ? current.previous : [],
    }));
    const controller = new AbortController();
    const timer = setTimeout(() => {
      searchPlaces(query, controller.signal)
        .then((results) => !controller.signal.aborted && setState({ status: "ready", results }))
        .catch(() => !controller.signal.aborted && setState({ status: "error" }));
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  return state;
}

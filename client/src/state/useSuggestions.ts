import { useEffect, useState } from "react";
import { searchPlaces, type PlaceLocation } from "../api/place.ts";

const DEBOUNCE_MS = 180;
/** Open-Meteo's geocoder sometimes stalls or drops a request, so a failure gets one quiet retry. */
const RETRY_MS = 1200;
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
 * A failed request is retried once before the error is shown.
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
    let timer: ReturnType<typeof setTimeout>;
    const load = (retriesLeft: number) => {
      searchPlaces(query, controller.signal)
        .then((results) => !controller.signal.aborted && setState({ status: "ready", results }))
        .catch(() => {
          if (controller.signal.aborted) return;
          if (retriesLeft > 0) timer = setTimeout(() => load(retriesLeft - 1), RETRY_MS);
          else setState({ status: "error" });
        });
    };
    timer = setTimeout(() => load(1), DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  return state;
}

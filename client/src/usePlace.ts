import { useCallback, useEffect, useRef, useState } from "react";
import { fetchPlace, type Place } from "./api/place.ts";

export type SearchState =
  | { status: "idle" }
  | { status: "loading"; city: string }
  | { status: "notFound"; city: string }
  | { status: "error"; message: string }
  | { status: "success"; place: Place };

const LAST_CITY_KEY = "weather-activity-ranker:last-city";

export function usePlace() {
  const [state, setState] = useState<SearchState>({ status: "idle" });
  const request = useRef<AbortController | null>(null);

  const search = useCallback(async (city: string) => {
    // Cancel the previous search so a slow old answer can't replace a newer one.
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setState({ status: "loading", city });
    try {
      const place = await fetchPlace(city, controller.signal);
      if (controller.signal.aborted) return;
      if (place) {
        setState({ status: "success", place });
        localStorage.setItem(LAST_CITY_KEY, city);
      } else {
        setState({ status: "notFound", city });
      }
    } catch (error) {
      if (controller.signal.aborted) return;
      setState({
        status: "error",
        message: error instanceof Error ? error.message : "Something went wrong.",
      });
    }
  }, []);

  // Like a weather app should, open on the last place you looked at.
  useEffect(() => {
    const lastCity = localStorage.getItem(LAST_CITY_KEY);
    if (lastCity) void search(lastCity);
    return () => request.current?.abort();
  }, [search]);

  return { state, search };
}

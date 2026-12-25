import { useCallback, useEffect, useRef, useState } from "react";
import { fetchCityRanking, type CityRanking } from "./api/cityRanking.ts";

export type SearchState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "notFound"; city: string }
  | { status: "error"; message: string }
  | { status: "success"; ranking: CityRanking };

export function useCityRanking() {
  const [state, setState] = useState<SearchState>({ status: "idle" });
  const request = useRef<AbortController | null>(null);

  useEffect(() => () => request.current?.abort(), []);

  const search = useCallback(async (city: string) => {
    // Cancel the previous search so a slow old answer can't replace a newer one.
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setState({ status: "loading" });
    try {
      const ranking = await fetchCityRanking(city, controller.signal);
      if (controller.signal.aborted) return;
      setState(ranking ? { status: "success", ranking } : { status: "notFound", city });
    } catch (error) {
      if (controller.signal.aborted) return;
      setState({
        status: "error",
        message: error instanceof Error ? error.message : "Something went wrong.",
      });
    }
  }, []);

  return { state, search };
}

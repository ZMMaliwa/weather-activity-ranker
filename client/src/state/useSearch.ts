import { useCallback, useRef, useState } from "react";
import { fetchPlace, type Place } from "../api/place.ts";
import { rememberPlace } from "./usePlace.ts";

export type SearchStatus =
  | { status: "idle" }
  | { status: "searching"; query: string }
  | { status: "notFound"; query: string }
  | { status: "error"; message: string };

/** Looks a place up before it's added to the list, so only real places get saved. */
export function useSearch(onFound: (query: string, place: Place) => void) {
  const [status, setStatus] = useState<SearchStatus>({ status: "idle" });
  const request = useRef<AbortController | null>(null);

  const search = useCallback(
    async (query: string) => {
      request.current?.abort();
      const controller = new AbortController();
      request.current = controller;
      setStatus({ status: "searching", query });
      try {
        const place = await fetchPlace(query, controller.signal);
        if (controller.signal.aborted) return;
        if (!place) return setStatus({ status: "notFound", query });
        rememberPlace(query, place);
        setStatus({ status: "idle" });
        onFound(query, place);
      } catch (error) {
        if (controller.signal.aborted) return;
        setStatus({ status: "error", message: error instanceof Error ? error.message : "Something went wrong." });
      }
    },
    [onFound],
  );

  return { status, search };
}

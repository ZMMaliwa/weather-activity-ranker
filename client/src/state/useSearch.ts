import { useCallback, useRef, useState } from "react";
import { fetchPlace, type Place, type PlaceRef } from "../api/place.ts";
import { rememberPlace } from "./usePlace.ts";

export type SearchStatus =
  | { status: "idle" }
  | { status: "searching"; label: string }
  | { status: "notFound"; label: string }
  | { status: "error"; message: string };

/** Loads a picked or typed place before it's added to the list, so only real places get saved. */
export function useSearch(onFound: (place: Place) => void) {
  const [status, setStatus] = useState<SearchStatus>({ status: "idle" });
  const request = useRef<AbortController | null>(null);

  const open = useCallback(
    async (ref: PlaceRef, label: string) => {
      request.current?.abort();
      const controller = new AbortController();
      request.current = controller;
      setStatus({ status: "searching", label });
      try {
        const place = await fetchPlace(ref, controller.signal);
        if (controller.signal.aborted) return;
        if (!place) return setStatus({ status: "notFound", label });
        rememberPlace(ref, place);
        setStatus({ status: "idle" });
        onFound(place);
      } catch (error) {
        if (controller.signal.aborted) return;
        setStatus({ status: "error", message: error instanceof Error ? error.message : "Something went wrong." });
      }
    },
    [onFound],
  );

  return { status, open };
}

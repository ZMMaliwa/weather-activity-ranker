import { useEffect, useState } from "react";

/** How long loaded weather counts as fresh, here and in the place caches. */
export const FRESH_FOR_MS = 10 * 60 * 1000;

/**
 * A number that goes up every 10 minutes and whenever the tab comes back into
 * view, for hooks to reload stale data on. A tab left open overnight would
 * otherwise keep showing yesterday as "Today".
 */
export function useRefreshTick(): number {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const bump = () => setTick((t) => t + 1);
    const timer = setInterval(bump, FRESH_FOR_MS);
    const onVisible = () => document.visibilityState === "visible" && bump();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);
  return tick;
}

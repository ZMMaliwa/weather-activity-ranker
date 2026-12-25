import { useEffect, useState } from "react";

/** How long loaded weather counts as fresh, here and in the place caches. */
export const FRESH_FOR_MS = 10 * 60 * 1000;

/**
 * How often to check. Data is timestamped when it arrives, a moment after the
 * page loads, so a 10-minute timer would find it just short of stale and wait
 * another 10. Checking every minute reloads within a minute of it going stale.
 */
export const CHECK_EVERY_MS = 60 * 1000;

/**
 * A number that goes up every minute and whenever the tab comes back into
 * view. Hooks re-check their data on it and reload what's older than
 * FRESH_FOR_MS; a fresh check costs nothing. A tab left open overnight would
 * otherwise keep showing yesterday as "Today".
 */
export function useRefreshTick(): number {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const bump = () => setTick((t) => t + 1);
    const timer = setInterval(bump, CHECK_EVERY_MS);
    const onVisible = () => document.visibilityState === "visible" && bump();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);
  return tick;
}

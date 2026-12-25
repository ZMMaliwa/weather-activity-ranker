import { useEffect, useState } from "react";
import { localMinutes } from "./sky.ts";

/** The place's local time in minutes after midnight, ticking once a minute. */
export function useLocalClock(utcOffsetSeconds: number | undefined): number | null {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);
  return utcOffsetSeconds === undefined ? null : localMinutes(utcOffsetSeconds, now);
}

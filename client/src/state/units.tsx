import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { degrees } from "../format.ts";

export type TemperatureUnit = "C" | "F";

const STORAGE_KEY = "weather-activity-ranker:temperature-unit";

/** The saved choice, or Celsius when there isn't one. */
export function loadUnit(): TemperatureUnit {
  try {
    return localStorage.getItem(STORAGE_KEY) === "F" ? "F" : "C";
  } catch {
    return "C";
  }
}

interface Units {
  unit: TemperatureUnit;
  setUnit: (unit: TemperatureUnit) => void;
  /** Formats a Celsius value in the chosen unit, e.g. "24°" or "75°". */
  degrees: (celsius: number) => string;
}

const UnitsContext = createContext<Units>({ unit: "C", setUnit: () => {}, degrees: (c) => degrees(c, "C") });

/** Data stays in Celsius everywhere; only what's shown changes. */
export function UnitsProvider({ children }: { children: ReactNode }) {
  const [unit, setUnitState] = useState(loadUnit);
  const setUnit = useCallback((next: TemperatureUnit) => {
    setUnitState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Not saved, but still applied for this visit.
    }
  }, []);
  const value = useMemo(() => ({ unit, setUnit, degrees: (c: number) => degrees(c, unit) }), [unit, setUnit]);
  return <UnitsContext.Provider value={value}>{children}</UnitsContext.Provider>;
}

export const useUnits = () => useContext(UnitsContext);

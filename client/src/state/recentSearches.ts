import type { PlaceLocation } from "../api/place.ts";

const STORAGE_KEY = "weather-activity-ranker:recent-searches";
const MAX_RECENT = 5;

/** Places picked from search, newest first, shown when the search box is empty. */
export function loadRecent(): PlaceLocation[] {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(stored) ? stored.filter((p) => typeof p?.name === "string").slice(0, MAX_RECENT) : [];
  } catch {
    return [];
  }
}

export function addRecent(place: PlaceLocation): PlaceLocation[] {
  const same = (p: PlaceLocation) => (place.id ? p.id === place.id : p.name === place.name && p.country === place.country);
  const next = [place, ...loadRecent().filter((p) => !same(p))].slice(0, MAX_RECENT);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  return next;
}

export function clearRecent(): PlaceLocation[] {
  localStorage.removeItem(STORAGE_KEY);
  return [];
}

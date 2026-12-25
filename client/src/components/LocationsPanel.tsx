import { useState, type FormEvent } from "react";
import { conditionLabel, degrees } from "../format.ts";
import { localMinutes, sceneAt } from "../sky.ts";
import { skyGradient } from "../skyPalette.ts";
import type { SavedPlace } from "../state/savedPlaces.ts";
import { usePlaceSummary } from "../state/usePlaceSummary.ts";
import type { SearchStatus } from "../state/useSearch.ts";
import { clock } from "./Hero.tsx";
import { SearchIcon } from "./Icons.tsx";

interface Props {
  places: SavedPlace[];
  selectedIndex: number;
  open: boolean;
  search: SearchStatus;
  onSearch: (query: string) => void;
  onSelect: (index: number) => void;
  onRemove: (label: string) => void;
  onClose: () => void;
}

/**
 * The list of saved places with a search box. On a phone it's a full screen you
 * open from the toolbar; on a desktop it's a sidebar that's always there.
 */
export function LocationsPanel({ places, selectedIndex, open, search, onSearch, onSelect, onRemove, onClose }: Props) {
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState(false);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (query.trim()) onSearch(query.trim());
  }

  return (
    <aside className={`locations ${open ? "open" : ""}`} aria-label="Saved places">
      <header className="locations-header">
        <h2>Weather</h2>
        {places.length > 0 && (
          <button type="button" className="text-button" onClick={() => setEditing((on) => !on)}>
            {editing ? "Done" : "Edit"}
          </button>
        )}
      </header>

      <form className="search" role="search" onSubmit={submit}>
        <label htmlFor="city" className="visually-hidden">
          City or town
        </label>
        <SearchIcon />
        <input
          id="city"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search for a city or town"
          maxLength={100}
          autoComplete="off"
          required
        />
        <button className="visually-hidden">Search</button>
      </form>

      <div aria-live="polite" className="search-status">
        {search.status === "searching" && <p>Looking up {search.query}…</p>}
        {search.status === "notFound" && <p>No place found called "{search.query}". Check the spelling?</p>}
        {search.status === "error" && <p className="error">{search.message}</p>}
      </div>

      {places.length === 0 ? (
        <p className="locations-empty">Search for a city to add it to your list.</p>
      ) : (
        <ul className="location-list">
          {places.map((place, i) => (
            <li key={place.label} className="location-item">
              {editing && (
                <button
                  type="button"
                  className="remove-button"
                  aria-label={`Remove ${place.label}`}
                  onClick={() => onRemove(place.label)}
                >
                  <span aria-hidden="true">−</span>
                </button>
              )}
              <LocationCard
                place={place}
                selected={i === selectedIndex}
                onSelect={() => {
                  onSelect(i);
                  onClose();
                }}
              />
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}

function LocationCard({ place, selected, onSelect }: { place: SavedPlace; selected: boolean; onSelect: () => void }) {
  const summary = usePlaceSummary(place.query);
  const today = summary?.daily[0];
  const background = summary
    ? skyGradient(sceneAt(summary.current, today, summary.utcOffsetSeconds))
    : undefined;

  return (
    <button
      type="button"
      className={`location-card ${selected ? "selected" : ""}`}
      style={{ background }}
      aria-current={selected ? "true" : undefined}
      onClick={onSelect}
    >
      <span className="location-card-top">
        <span>
          <span className="location-card-name">{summary?.location.name ?? place.label}</span>
          <span className="location-card-time">
            {summary ? clock(localMinutes(summary.utcOffsetSeconds)) : " "}
          </span>
        </span>
        <span className="location-card-temp">{summary ? degrees(summary.current.temperatureC) : ""}</span>
      </span>
      <span className="location-card-bottom">
        <span>{summary ? conditionLabel(summary.current.condition, summary.current.isDay) : ""}</span>
        {today && summary && (
          <span>
            H:{degrees(Math.max(today.tempMaxC, summary.current.temperatureC))} L:
            {degrees(Math.min(today.tempMinC, summary.current.temperatureC))}
          </span>
        )}
      </span>
    </button>
  );
}

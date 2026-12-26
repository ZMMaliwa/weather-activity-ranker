import { useState } from "react";
import type { PlaceLocation } from "../api/place.ts";
import { conditionLabel } from "../format.ts";
import { localMinutes, sceneAt } from "../sky.ts";
import { paletteFor, skyGradient } from "../skyPalette.ts";
import { CardClouds } from "./Clouds.tsx";
import { refOf, type SavedPlace } from "../state/savedPlaces.ts";
import { useUnits } from "../state/units.tsx";
import { usePlaceSummary } from "../state/usePlaceSummary.ts";
import type { SearchStatus } from "../state/useSearch.ts";
import { clock } from "./Hero.tsx";
import { PlaceSearch } from "./PlaceSearch.tsx";

interface Props {
  id: string;
  places: SavedPlace[];
  selectedIndex: number;
  open: boolean;
  search: SearchStatus;
  recent: PlaceLocation[];
  onPick: (place: PlaceLocation) => void;
  onSubmitText: (text: string) => void;
  onClearRecent: () => void;
  onSelect: (index: number) => void;
  onRemove: (label: string) => void;
  onClose: () => void;
}

/**
 * The list of saved places with a search box. On a phone it's a full screen you
 * open from the toolbar; on a desktop it's a sidebar that's always there.
 */
export function LocationsPanel(props: Props) {
  const { places, selectedIndex, open, search, onSelect, onRemove, onClose } = props;
  const [editing, setEditing] = useState(false);

  return (
    <aside
      id={props.id}
      // Focusable from code only, so opening the drawer can move focus into it.
      tabIndex={-1}
      className={["locations", open && "open", places.length > 0 && "has-menu"].filter(Boolean).join(" ")}
      aria-label="Saved places"
    >
      <header className="locations-header">
        <h2>Weather</h2>
        <span className="locations-actions">
          <UnitSwitch />
          {places.length > 0 && (
            <button type="button" className="text-button" onClick={() => setEditing((on) => !on)}>
              {editing ? "Done" : "Edit"}
            </button>
          )}
        </span>
      </header>

      <PlaceSearch
        recent={props.recent}
        busy={search.status === "searching"}
        onPick={props.onPick}
        onSubmitText={props.onSubmitText}
        onClearRecent={props.onClearRecent}
      />

      <div aria-live="polite" className="search-status">
        {search.status === "searching" && <p>Loading {search.label}…</p>}
        {search.status === "notFound" && <p>No place found called "{search.label}". Check the spelling?</p>}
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

/** A two-way °C / °F switch. Readings are stored in Celsius and converted only for display. */
function UnitSwitch() {
  const { unit, setUnit } = useUnits();
  return (
    <span className="unit-switch" role="group" aria-label="Temperature unit">
      {(["C", "F"] as const).map((u) => (
        <button
          key={u}
          type="button"
          aria-pressed={unit === u}
          aria-label={u === "C" ? "Celsius" : "Fahrenheit"}
          onClick={() => setUnit(u)}
        >
          °{u}
        </button>
      ))}
    </span>
  );
}

function LocationCard({ place, selected, onSelect }: { place: SavedPlace; selected: boolean; onSelect: () => void }) {
  const summary = usePlaceSummary(refOf(place));
  const { degrees } = useUnits();
  const today = summary?.daily[0];
  const scene = summary && sceneAt(summary.current, today, summary.utcOffsetSeconds);
  const palette = scene && paletteFor(scene);

  return (
    <button
      type="button"
      className={`location-card ${selected ? "selected" : ""}`}
      style={{ background: scene ? skyGradient(scene) : undefined }}
      aria-current={selected ? "true" : undefined}
      onClick={onSelect}
    >
      {scene && palette && <CardClouds coverage={scene.cloudCover} lit={palette.cloud} shade={palette.shade} />}
      <span className="location-card-top">
        <span>
          <span className="location-card-name">{summary?.location.name ?? place.label.split(",")[0]}</span>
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

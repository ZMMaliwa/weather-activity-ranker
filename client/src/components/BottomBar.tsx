import type { SavedPlace } from "../state/savedPlaces.ts";
interface Props {
  places: SavedPlace[];
  selectedIndex: number;
  onSelect: (index: number) => void;
}

/** The phone's bottom toolbar: a dot per saved place. Hidden on desktop. */
export function BottomBar({ places, selectedIndex, onSelect }: Props) {
  return (
    <nav className="bottom-bar" aria-label="Places">
      <span className="dots">
        {places.map((place, i) => (
          <button
            key={place.label}
            type="button"
            className={`dot ${i === selectedIndex ? "active" : ""}`}
            aria-label={`Show ${place.label}`}
            aria-current={i === selectedIndex ? "true" : undefined}
            onClick={() => onSelect(i)}
          />
        ))}
      </span>
    </nav>
  );
}

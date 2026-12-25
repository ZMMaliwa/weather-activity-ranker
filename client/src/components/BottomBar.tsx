import type { SavedPlace } from "../state/savedPlaces.ts";
import { Glyph } from "./Icons.tsx";

interface Props {
  places: SavedPlace[];
  selectedIndex: number;
  onSelect: (index: number) => void;
  onOpenList: () => void;
}

/** The phone's bottom toolbar: a dot per saved place and a button for the list. Hidden on desktop. */
export function BottomBar({ places, selectedIndex, onSelect, onOpenList }: Props) {
  return (
    <nav className="bottom-bar" aria-label="Places">
      <span className="bottom-bar-spacer" />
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
      <button type="button" className="icon-button" aria-label="Show saved places" onClick={onOpenList}>
        <Glyph name="list" size={22} />
      </button>
    </nav>
  );
}

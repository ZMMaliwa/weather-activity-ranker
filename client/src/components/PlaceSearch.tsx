import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import type { PlaceLocation } from "../api/place.ts";
import { useSuggestions } from "../state/useSuggestions.ts";
import { SearchIcon } from "./Icons.tsx";

interface Props {
  recent: PlaceLocation[];
  /** True while a picked place is loading. */
  busy: boolean;
  onPick: (place: PlaceLocation) => void;
  /** Enter with no suggestion to pick: look the text up by name. */
  onSubmitText: (text: string) => void;
  onClearRecent: () => void;
}

/** "ZA" → 🇿🇦, using the regional indicator letters every platform turns into a flag. */
function flag(countryCode: string | null): string {
  if (!countryCode || !/^[a-z]{2}$/i.test(countryCode)) return "";
  return String.fromCodePoint(...[...countryCode.toUpperCase()].map((c) => 0x1f1a5 + c.charCodeAt(0)));
}

/** Bolds the part of the name that matches what was typed. */
function Highlight({ text, match }: { text: string; match: string }) {
  const at = match ? text.toLowerCase().indexOf(match.toLowerCase()) : -1;
  if (at < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, at)}
      <mark>{text.slice(at, at + match.length)}</mark>
      {text.slice(at + match.length)}
    </>
  );
}

const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

/**
 * A search box that suggests places as you type, following the WAI-ARIA
 * combobox pattern: arrow keys move through the list, Enter picks, Escape closes.
 * With nothing typed it offers recent searches instead.
 */
export function PlaceSearch({ recent, busy, onPick, onSubmitText, onClearRecent }: Props) {
  const [text, setText] = useState("");
  const [focused, setFocused] = useState(false);
  const [active, setActive] = useState(-1);
  const input = useRef<HTMLInputElement>(null);
  const listId = useId();
  const suggestions = useSuggestions(text);

  const typed = text.trim().length >= 2;
  const items: PlaceLocation[] = !typed
    ? recent
    : suggestions.status === "ready"
      ? suggestions.results
      : suggestions.status === "loading"
        ? suggestions.previous
        : [];
  const loading = busy || suggestions.status === "loading";
  const noMatches = typed && suggestions.status === "ready" && items.length === 0;
  const open = focused && (items.length > 0 || noMatches || suggestions.status === "error");

  // Keep the highlight on the list as it changes underneath.
  useEffect(() => setActive(-1), [text]);

  // ⌘K / Ctrl+K or "/" jumps to search from anywhere, as in most desktop apps.
  useEffect(() => {
    function onKey(event: globalThis.KeyboardEvent) {
      const typing = event.target instanceof HTMLElement && /^(INPUT|TEXTAREA)$/.test(event.target.tagName);
      if ((event.key === "k" && (event.metaKey || event.ctrlKey)) || (event.key === "/" && !typing)) {
        event.preventDefault();
        input.current?.focus();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function pick(place: PlaceLocation) {
    onPick(place);
    setText("");
    input.current?.blur();
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (items.length === 0) return;
      event.preventDefault();
      // Cycle through the options and back to the text box itself (-1).
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((i) => {
        const next = i + step;
        if (next < -1) return items.length - 1;
        if (next >= items.length) return -1;
        return next;
      });
    } else if (event.key === "Enter") {
      event.preventDefault();
      // While new suggestions load, the list still shows the ones for shorter
      // text ("Bat" while "Bath" loads), so only a highlighted one is picked;
      // otherwise the typed text is looked up as it is.
      const stale = typed && suggestions.status === "loading";
      const chosen = items[active] ?? (typed && !stale ? items[0] : undefined);
      if (chosen) pick(chosen);
      else if (text.trim()) onSubmitText(text.trim());
    } else if (event.key === "Escape") {
      if (text) {
        // Clearing the text is all this Escape does; the next one can close the list.
        event.stopPropagation();
        setText("");
      } else input.current?.blur();
    }
  }

  const optionId = (i: number) => `${listId}-option-${i}`;

  return (
    <div className={`place-search ${focused ? "focused" : ""}`}>
      <div className="search-row">
        <div className="search">
          <SearchIcon />
          <label htmlFor="city" className="visually-hidden">
            City or town
          </label>
          <input
            ref={input}
            id="city"
            role="combobox"
            aria-expanded={open}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={open && active >= 0 ? optionId(active) : undefined}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onKeyDown={onKeyDown}
            placeholder="Search for a city or town"
            maxLength={100}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="search"
          />
          {loading && <span className="search-spinner" aria-hidden="true" />}
          {text && !loading && (
            <button
              type="button"
              className="search-clear"
              aria-label="Clear search"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                setText("");
                input.current?.focus();
              }}
            >
              <span aria-hidden="true">×</span>
            </button>
          )}
          {!text && !focused && (
            <kbd className="search-shortcut" aria-hidden="true">
              {isMac ? "⌘K" : "Ctrl K"}
            </kbd>
          )}
        </div>
        <button
          type="button"
          className="search-cancel"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            setText("");
            input.current?.blur();
          }}
        >
          Cancel
        </button>
      </div>

      <div className="suggestions" hidden={!open}>
        {!typed && items.length > 0 && (
          <div className="suggestions-header">
            <span>Recent</span>
            <button type="button" className="text-button small" onMouseDown={(e) => e.preventDefault()} onClick={onClearRecent}>
              Clear
            </button>
          </div>
        )}
        <ul id={listId} role="listbox" aria-label={typed ? "Suggestions" : "Recent searches"}>
          {items.map((place, i) => (
            <li
              key={place.id ?? `${place.name}-${place.country}-${i}`}
              id={optionId(i)}
              role="option"
              aria-selected={i === active}
              className={i === active ? "active" : ""}
              onMouseDown={(e) => e.preventDefault()}
              onMouseEnter={() => setActive(i)}
              onClick={() => pick(place)}
            >
              <span className="suggestion-flag" aria-hidden="true">
                {flag(place.countryCode) || "📍"}
              </span>
              <span className="suggestion-text">
                <span className="suggestion-name">
                  <Highlight text={place.name} match={typed ? text.trim() : ""} />
                </span>
                <span className="suggestion-detail">{[place.region, place.country].filter(Boolean).join(", ")}</span>
              </span>
            </li>
          ))}
        </ul>
        {noMatches && <p className="suggestions-empty">No places match "{text.trim()}".</p>}
        {suggestions.status === "error" && typed && (
          <p className="suggestions-empty">Suggestions aren't available right now. Press Enter to search.</p>
        )}
      </div>
    </div>
  );
}

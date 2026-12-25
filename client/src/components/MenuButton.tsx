import { Glyph } from "./Icons.tsx";

interface Props {
  open: boolean;
  onToggle: () => void;
}

/** The phone's top-left button for the saved places list: a hamburger, or an X while the list is open. Hidden on desktop. */
export function MenuButton({ open, onToggle }: Props) {
  return (
    <button
      type="button"
      className={`icon-button menu-toggle ${open ? "open" : ""}`.trim()}
      aria-label={open ? "Close saved places" : "Show saved places"}
      aria-expanded={open}
      onClick={onToggle}
    >
      <Glyph name={open ? "close" : "menu"} size={22} />
    </button>
  );
}

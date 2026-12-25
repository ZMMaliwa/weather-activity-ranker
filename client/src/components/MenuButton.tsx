import type { Ref } from "react";
import { Glyph } from "./Icons.tsx";

interface Props {
  open: boolean;
  /** The id of the drawer it opens. */
  controls: string;
  onToggle: () => void;
  ref?: Ref<HTMLButtonElement>;
}

/** The phone's top-left button for the saved places list: a hamburger, or an X while the list is open. Hidden on desktop. */
export function MenuButton({ open, controls, onToggle, ref }: Props) {
  return (
    <button
      ref={ref}
      type="button"
      className={`icon-button menu-toggle ${open ? "open" : ""}`.trim()}
      aria-label={open ? "Close saved places" : "Show saved places"}
      aria-expanded={open}
      aria-controls={controls}
      onClick={onToggle}
    >
      <Glyph name={open ? "close" : "menu"} size={22} />
    </button>
  );
}

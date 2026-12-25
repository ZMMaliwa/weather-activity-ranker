import type { ReactNode } from "react";
import { Glyph, type GlyphName } from "./Icons.tsx";

interface Props {
  title: string;
  icon: GlyphName;
  /** Grid area class, which sets how much room the card takes in each layout. */
  className?: string;
  children: ReactNode;
}

/** The frosted panel with a small uppercase header that every section sits in. */
export function Card({ title, icon, className = "", children }: Props) {
  const id = `card-${title.toLowerCase().replace(/[^a-z]+/g, "-")}`;
  return (
    <section className={`card ${className}`} aria-labelledby={id}>
      <h2 id={id} className="card-title">
        <Glyph name={icon} size={14} />
        {title}
      </h2>
      {children}
    </section>
  );
}

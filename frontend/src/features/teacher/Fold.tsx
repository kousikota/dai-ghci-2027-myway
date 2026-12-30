import type { ReactNode } from "react";

/**
 * A section of the teacher's home page that opens and closes when its heading is pressed, so a
 * long page stays short. The note beside the heading says what is inside while it is closed.
 */
export function Fold({
  title,
  note,
  open = false,
  level = 2,
  bare = false,
  children,
}: {
  title: string;
  note?: string;
  open?: boolean;
  level?: 2 | 3;
  /** On a page of its own, whose title already says what this is: no heading, always open. */
  bare?: boolean;
  children: ReactNode;
}) {
  const Heading = level === 2 ? "h2" : "h3";
  if (bare) {
    return (
      <div className="fold-bare">
        {note && <p className="fold-note">{note}</p>}
        {children}
      </div>
    );
  }
  return (
    <details className={`fold fold-${level}`} open={open}>
      <summary>
        <Heading>{title}</Heading>
        {note && <span className="fold-note">{note}</span>}
      </summary>
      <div className="fold-body">{children}</div>
    </details>
  );
}

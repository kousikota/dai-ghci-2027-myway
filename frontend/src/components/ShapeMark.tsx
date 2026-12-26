import type { ReactNode } from "react";

import type { Shape } from "../api/lessons";

// The neutral corner shapes printed on handouts (the same drawings as build_worksheets.py).
const PATHS: Record<Shape, ReactNode> = {
  circle: <circle cx="8" cy="8" r="5" />,
  triangle: <path d="M8 2.5 13.5 12.5H2.5Z" />,
  square: <rect x="3" y="3" width="10" height="10" />,
  diamond: <path d="M8 2 14 8 8 14 2 8Z" />,
  plus: <path d="M8 2.5V13.5M2.5 8H13.5" />,
};

/** A handout's corner shape. Give a label where the shape is the only clue on screen. */
export function ShapeMark({ shape, size = 20, label }: { shape: Shape; size?: number; label?: string }) {
  return (
    <svg
      className="shape-mark"
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinejoin="round"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {PATHS[shape]}
    </svg>
  );
}

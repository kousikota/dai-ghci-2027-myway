import { useEffect, useRef, type ReactNode } from "react";

import { ChangePassword } from "./ChangePassword";
import { SignOutButton } from "./SignOutButton";

/**
 * The round "who am I" button at the top of a signed-in page. Pressing it opens a small panel
 * with the user's own details and the way to sign out. It closes on Escape or a press outside.
 */
export function UserMenu({ title, children }: { title: string; children: ReactNode }) {
  const menu = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    function close() {
      if (menu.current) menu.current.open = false;
    }
    function onPointerDown(event: PointerEvent) {
      if (menu.current && !menu.current.contains(event.target as Node)) close();
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") close();
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  return (
    <details className="user-menu" ref={menu}>
      <summary aria-label="Your account">
        <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
          <circle cx="12" cy="8.5" r="4" fill="currentColor" />
          <path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" fill="currentColor" />
        </svg>
      </summary>
      <div className="user-menu-panel">
        <h2>{title}</h2>
        {children}
        <ChangePassword />
        <SignOutButton />
      </div>
    </details>
  );
}

/** The user's details in the panel: a short list of labels and values. */
export function UserFacts({ facts }: { facts: [label: string, value: string][] }) {
  return (
    <dl className="user-facts">
      {facts.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

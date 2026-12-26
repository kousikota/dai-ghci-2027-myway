import { useRef, type KeyboardEvent, type ReactNode } from "react";

export interface Tab<K extends string> {
  key: K;
  label: ReactNode;
}

interface TabsProps<K extends string> {
  /** Names the tab list for screen readers. */
  label: string;
  /** Prefix for the tab and panel ids: `${idBase}-tab-${key}` and `${idBase}-panel`. */
  idBase: string;
  tabs: Tab<K>[];
  /** The selected tab, or null before the user has chosen one. */
  selected: K | null;
  onSelect: (key: K) => void;
  className?: string;
}

/**
 * A row of tabs following the WAI-ARIA tabs pattern: Tab enters the selected tab, the arrow,
 * Home and End keys move between tabs. Put the content in a `TabPanel`.
 */
export function Tabs<K extends string>({
  label,
  idBase,
  tabs,
  selected,
  onSelect,
  className = "tabs",
}: TabsProps<K>) {
  const buttons = useRef<Map<K, HTMLButtonElement>>(new Map());

  function onKeyDown(event: KeyboardEvent) {
    // With nothing selected yet, the arrows start from before the first tab.
    const index = tabs.findIndex((tab) => tab.key === selected);
    const moves: Record<string, number> = {
      ArrowRight: index + 1,
      ArrowDown: index + 1,
      ArrowLeft: index - 1,
      ArrowUp: index - 1,
      Home: 0,
      End: tabs.length - 1,
    };
    const next = moves[event.key];
    if (next === undefined) return;
    event.preventDefault();
    const tab = tabs[(next + tabs.length) % tabs.length];
    if (!tab) return;
    const key = tab.key;
    onSelect(key);
    buttons.current.get(key)?.focus();
  }

  return (
    <div role="tablist" aria-label={label} className={className} onKeyDown={onKeyDown}>
      {tabs.map((tab, position) => (
        <button
          key={tab.key}
          ref={(element) => {
            if (element) buttons.current.set(tab.key, element);
            else buttons.current.delete(tab.key);
          }}
          type="button"
          role="tab"
          id={`${idBase}-tab-${tab.key}`}
          aria-selected={tab.key === selected}
          aria-controls={`${idBase}-panel`}
          tabIndex={tab.key === selected || (selected === null && position === 0) ? 0 : -1}
          onClick={() => onSelect(tab.key)}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}

/** The content of the selected tab. */
export function TabPanel({
  idBase,
  selected,
  className,
  children,
}: {
  idBase: string;
  selected: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      role="tabpanel"
      id={`${idBase}-panel`}
      aria-labelledby={`${idBase}-tab-${selected}`}
      tabIndex={0}
      className={className}
    >
      {children}
    </div>
  );
}

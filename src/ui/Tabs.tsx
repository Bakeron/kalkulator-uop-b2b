import { useState, type KeyboardEvent } from "react";

/** A row of tabs (WAI-ARIA tabs: arrows, Home and End move between them). */
export default function Tabs<K extends string>({
  items,
  chosen,
  onChange,
  label,
  prefix,
  className,
  panelOf = (k) => `panel-${k}`,
}: {
  items: readonly { key: K; label: string }[];
  chosen: K;
  onChange: (k: K) => void;
  label: string;
  prefix: string;
  className: string;
  /** Where each tab's panel is: `panel-<key>` by default. */
  panelOf?: (k: K) => string;
}) {
  // The tab clicked is shown chosen at once, while the view under it is still fading (ui/fade.ts)
  // - only the row redraws, not the whole page. It stands until `chosen` moves on.
  const [aim, setAim] = useState<{ from: K; to: K } | null>(null);
  // Once `chosen` moved on, the aim is spent - else the app going back to the old tab by itself
  // (Back, "Zapisz i udostępnij", first steps) would show the clicked one chosen again.
  if (aim && aim.from !== chosen) setAim(null);
  const shown = aim && aim.from === chosen ? aim.to : chosen;
  const pick = (k: K) => {
    setAim({ from: chosen, to: k });
    onChange(k);
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = items.findIndex((t) => t.key === shown);
    const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: items.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    const t = items[(next + items.length) % items.length]!;
    pick(t.key);
    document.getElementById(`${prefix}-${t.key}`)?.focus();
  };
  return (
    <div className={className} role="tablist" aria-label={label} onKeyDown={onKey}>
      {items.map((t) => (
        <button
          key={t.key}
          id={`${prefix}-${t.key}`}
          type="button"
          role="tab"
          aria-selected={t.key === shown}
          aria-controls={panelOf(t.key)}
          tabIndex={t.key === shown ? 0 : -1}
          onClick={() => pick(t.key)}
          data-text={t.label}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

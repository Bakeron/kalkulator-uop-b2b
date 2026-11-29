/**
 * The icons of the header, drawn with a thin line like the rest of the drawing (plan A29, B5 a).
 * Moved out of App.tsx (audit of publication 29.11.2026, point 5 a).
 */

/** "Zapisz i udostępnij": an arrow into a tray, drawn like the rest. */
export function SaveIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square">
      <path d="M4 14v6.5h16V14" />
      <g className="top__move">
        <path d="M12 3.5v11" />
        <path d="M8 11l4 4 4-4" />
      </g>
    </svg>
  );
}

/** "Sprawdź przepisy z AI": a magnifier over two lines of a regulation. */
export function CheckIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square">
      <path d="M3.5 6h7M3.5 10h4M3.5 14h5" />
      <g className="top__move">
        <circle cx="14.5" cy="11" r="5" />
        <path d="M18 14.5l3.5 3.5" />
      </g>
    </svg>
  );
}

/** "Instrukcja": an open book with a spine. */
export function GuideIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" strokeLinejoin="miter">
      <path d="M12 7v12.5" />
      <path className="top__move" d="M12 7c-2-1.5-5-2-8.5-1.5v12.5c3.5-.5 6.5 0 8.5 1.5" />
      <path d="M12 7c2-1.5 5-2 8.5-1.5v12.5c-3.5-.5-6.5 0-8.5 1.5" />
    </svg>
  );
}

/** The gear of "Ustawienia", drawn with a thin line like the rest of the drawing. */
export function Gear() {
  const teeth = Array.from({ length: 8 }, (_, i) => i * 45);
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square">
      <circle cx="12" cy="12" r="6.5" />
      <circle cx="12" cy="12" r="2.5" />
      {teeth.map((deg) => (
        <line key={deg} x1="12" y1="2.5" x2="12" y2="5.5" transform={`rotate(${deg} 12 12)`} />
      ))}
    </svg>
  );
}

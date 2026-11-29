/**
 * "Uwagi" under the title block (audit of functions 29.11.2026, point 1 a): the notes of a drawing -
 * numbered, the first two always in sight, the rest under "Więcej". Each one has its "?" with the act.
 */
import Hint from "./Hint";
import More from "./More";
import type { Warning } from "./warnings";

/** How many notes stay in sight without "Więcej". */
export const NOTES_SHOWN = 2;

function Note({ w }: { w: Warning }) {
  return (
    <li className="notes__item">
      <span>{w.text}</span> <Hint term={w.text} hint={w.hint} />
    </li>
  );
}

export default function Notes({ list }: { list: Warning[] }) {
  if (list.length === 0) return null;
  const shown = list.slice(0, NOTES_SHOWN);
  const rest = list.slice(NOTES_SHOWN);
  return (
    <section className="notes" aria-labelledby="notes-t">
      <h3 id="notes-t" className="notes__title">
        Uwagi do wyniku
      </h3>
      <ol className="notes__list">
        {shown.map((w) => (
          <Note key={w.key} w={w} />
        ))}
      </ol>
      {rest.length > 0 && (
        <details className="card__more notes__more">
          <More />
          <ol className="notes__list" start={NOTES_SHOWN + 1}>
            {rest.map((w) => (
              <Note key={w.key} w={w} />
            ))}
          </ol>
        </details>
      )}
    </section>
  );
}

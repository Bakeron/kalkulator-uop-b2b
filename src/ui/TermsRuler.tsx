/**
 * The payment dates of a firm on two rulers (plan A31, B6 a) instead of sentences: a month with a
 * notch on the 20th and 25th, a year with the notches of the yearly returns. For a screen reader
 * each ruler is a plain list of dates.
 */

interface Mark {
  /** Where on the ruler, 0-1. */
  at: number;
  when: string;
  what: string;
}

const MONTH: Mark[] = [
  { at: 19.5 / 31, when: "20.", what: "ZUS i zaliczka PIT" },
  { at: 24.5 / 31, when: "25.", what: "VAT" },
];

/** Day of the year (not a leap one) of 30 April and 20 May, the middle of the day. */
const YEAR: Mark[] = [
  { at: 119.5 / 365, when: "30 IV", what: "zeznanie PIT" },
  { at: 139.5 / 365, when: "20 V", what: "zdrowotna za rok" },
];

function Ruler({ title, marks, ends, kind }: { title: string; marks: Mark[]; ends: [string, string]; kind: "month" | "year" }) {
  return (
    <figure className={`ruler ruler--${kind}`}>
      <figcaption className="ruler__title">{title}</figcaption>
      <div className="ruler__body">
        <div className="ruler__bar" aria-hidden="true">
          <span>{ends[0]}</span>
          <span>{ends[1]}</span>
        </div>
        <ul className="ruler__marks">
          {marks.map((m, i) => (
            // Past the middle the name goes to the left of its notch, so it never runs off the ruler.
            <li
              key={m.when}
              className={`ruler__mark${i % 2 ? " ruler__mark--down" : ""}${m.at > 0.5 ? " ruler__mark--left" : ""}`}
              style={m.at > 0.5 ? { right: `${(100 - m.at * 100).toFixed(2)}%` } : { left: `${(m.at * 100).toFixed(2)}%` }}
            >
              <span>
                <strong>{m.when}</strong> {m.what}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </figure>
  );
}

export default function TermsRuler() {
  return (
    <div className="rulers">
      <Ruler title="Co miesiąc - za poprzedni miesiąc" marks={MONTH} ends={["1", "31"]} kind="month" />
      <Ruler title="Raz w roku - za poprzedni rok" marks={YEAR} ends={["I", "XII"]} kind="year" />
    </div>
  );
}

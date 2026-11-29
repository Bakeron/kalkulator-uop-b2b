/**
 * "Co się zmieni i kiedy" (assumption A1 "Przepisy na dziś i po zmianach") as a time line (plan
 * A31, B6 a): one stop per date, at each stop a card "było → będzie" with how sure the change is -
 * a word and a line (full: sure, dashed: passed and waiting, dotted: a bill or an estimate), never
 * a colour alone - and whether the result counts it now. The rest of the text unfolds under "Więcej".
 */
import type { RatesFile } from "../calc/rates";
import { checkedText, counted, splitSource, STATUS_WORDS, type Change, type RulesChoice } from "./rules";
import { plural } from "./format";
import More from "./More";

/** "4 806 zł → 4 950 zł" as the two values; a description stays one text. */
function beforeAfter(what: string): [string, string] | null {
  const parts = what.split(" → ");
  return parts.length === 2 ? [parts[0]!, parts[1]!] : null;
}

/** The first sentence of a description, the rest goes under "Więcej". */
function firstSentence(text: string): [string, string] {
  const end = text.search(/\.\s/);
  return end < 0 ? [text, ""] : [text.slice(0, end + 1), text.slice(end + 2)];
}

const stopName = (from: string) => (from === "nieznane" ? "termin nieznany" : from);

export default function UpcomingChanges({
  changes,
  now,
  target,
  chosen,
}: {
  changes: Change[];
  now: RatesFile;
  target: RatesFile;
  chosen: RulesChoice;
}) {
  // The stops in the order of the list - it is sorted from sure to uncertain, so dates come first.
  const stops = [...new Set(changes.map((c) => c.from))];
  const count = (from: string) => changes.filter((c) => c.from === from).length;
  return (
    <section className="changes" aria-labelledby="changes-title">
      <h3 id="changes-title" className="changes__head">
        Co się zmieni i kiedy
      </h3>
      <p className="answer__note">
        Dziś: stawki {now.year} roku.{target.year !== now.year && ` Od 1 stycznia ${target.year} - to, co niżej.`} Czy zmiana jest w
        wyniku, ustawiasz przełącznikiem nad wynikiem.
      </p>
      <ul className="changes__key" aria-label="Pewność zmiany">
        <li className="changes__key--pewne">pewne</li>
        <li className="changes__key--uchwalone">uchwalone, czeka</li>
        <li className="changes__key--niepewne">projekt albo zapowiedź</li>
      </ul>
      {changes.length === 0 && <p className="answer__note">Nic nie zapowiedziano.</p>}
      <ol className="changes__line">
        {stops.map((from) => (
          <li key={from} className="changes__stop">
            <h4 className="changes__when">
              {stopName(from)}
              <span className="changes__count">
                {count(from)} {plural(count(from), "zmiana", "zmiany", "zmian")}
              </span>
            </h4>
            <ul className="changes__cards">
              {changes
                .filter((c) => c.from === from)
                .map((c) => (
                  <ChangeCard key={`${c.title}|${c.pending}`} change={c} inResult={counted(c, chosen, target)} />
                ))}
            </ul>
          </li>
        ))}
      </ol>
    </section>
  );
}

function ChangeCard({ change: c, inResult }: { change: Change; inResult: boolean }) {
  const pair = beforeAfter(c.what);
  const [lead, rest] = pair ? [c.what, ""] : firstSentence(c.what);
  const { ref, rest: article } = splitSource(c.source);
  return (
    <li className={`changes__card changes__card--${c.group}`}>
      <div className="changes__top">
        <span className="changes__name">{c.title}</span>
        <span className={inResult ? "changes__in changes__in--yes" : "changes__in"}>
          {!c.inCalc ? "nie zmienia kwot" : inResult ? "w wyniku" : "nie w wyniku"}
        </span>
      </div>
      {pair ? (
        <p className="changes__pair">
          <span>
            <span className="changes__was">było</span> {pair[0]}
          </span>
          <span aria-hidden="true" className="changes__arrow">
            →
          </span>
          <span>
            <span className="changes__was">będzie</span> <strong>{pair[1]}</strong>
          </span>
        </p>
      ) : (
        <p className="changes__what">{lead}</p>
      )}
      <p className="changes__meta">
        <span className="changes__status">{STATUS_WORDS[c.status]}</span> ·{" "}
        <a href={c.url} target="_blank" rel="noreferrer noopener">
          {ref}
        </a>{" "}
        · {checkedText(c)}
      </p>
      {(rest || c.note || article) && (
        <details className="card__more">
          <More />
          {rest && <p>{rest}</p>}
          {c.note && <p>{c.note}</p>}
          {article && <p className="changes__meta">{article}</p>}
        </details>
      )}
    </li>
  );
}

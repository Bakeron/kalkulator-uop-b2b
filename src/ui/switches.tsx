/**
 * The two switches above the amounts and the result: which amounts are known, which rules count.
 * Moved out of App.tsx (audit of publication 29.11.2026, point 5 a).
 */
import Hint from "./Hint";
import { MAIN_HINTS } from "./hints";
import { KNOWN, type Known } from "./model";
import Reveal from "./Reveal";
import type { RulesOption } from "./rules";

/** "Przepisy na dziś / od 1.01.2027 pewne / z projektami" above the result. */
export function RulesSwitch({ options, chosen, onChange }: { options: RulesOption[]; chosen: RulesOption; onChange: (o: RulesOption) => void }) {
  if (options.length < 2) return null;
  return (
    <div className="rules">
      <fieldset className="rules__switch">
        <legend className="sr-only">Według jakich przepisów liczyć</legend>
        {options.map((o) => (
          <label key={o.key}>
            <input type="radio" name="rules" checked={chosen === o} onChange={() => onChange(o)} />
            <span data-text={o.label}>{o.label}</span>
          </label>
        ))}
      </fieldset>
      <Reveal show={chosen.mark !== null}>
        {() => (
          <p className="rules__mark" role="status">
            <span>{chosen.mark}</span>{" "}
            <button
              type="button"
              className="link"
              onClick={(e) => {
                // The button goes away with the change - the focus goes to the chosen "Przepisy na dziś".
                const today = e.currentTarget.closest(".rules")?.querySelector<HTMLInputElement>("input[name='rules']");
                onChange(options[0]!);
                today?.focus();
              }}
            >
              Wróć do przepisów na dziś
            </button>
          </p>
        )}
      </Reveal>
    </div>
  );
}

export const KNOWN_NAME: Record<Known, string> = { obie: "obie kwoty", uop: "tylko UoP", b2b: "tylko B2B" };

/** "Znam: obie kwoty / tylko UoP / tylko B2B" above the two amounts (plan A26). */
export function KnownSwitch({ known, onChange }: { known: Known; onChange: (k: Known) => void }) {
  return (
    <div className="known">
      {/* A visible legend would shift the sliding line (ui/marks.ts), so the word is beside it. */}
      <div className="known__lead">
        <span aria-hidden="true">Znam</span>
        <Hint term="Znam obie kwoty albo tylko jedną" hint={MAIN_HINTS.known} />
      </div>
      <fieldset className="rules__switch">
        <legend className="sr-only">Które kwoty znam</legend>
        {KNOWN.map((k) => (
          <label key={k}>
            <input type="radio" name="known" checked={known === k} onChange={() => onChange(k)} />
            <span data-text={KNOWN_NAME[k]}>{KNOWN_NAME[k]}</span>
          </label>
        ))}
      </fieldset>
    </div>
  );
}

/**
 * The two amounts at the top: a field to type in (złoty, euro or dollars; a month, a day or an
 * hour for B2B) and a computed amount in place of the field (plan A26).
 * Moved out of App.tsx (audit of publication 29.11.2026, point 5 a).
 */
import { useId, useState } from "react";
import type { RateKind } from "../calc/b2b";
import { formatZl, type Money } from "../calc/money";
import { CURRENCY_SIGN, fromForeign, toForeign } from "./currency";
import { dateShort, parseZl, zlWhole } from "./format";
import Hint, { type HintText } from "./Hint";
import type { Currency, FxRate } from "./refresh";
import Reveal from "./Reveal";
import Rolling from "./Rolling";
import { MONEY_MAX } from "./saved";

/** The unit of the B2B rate: in the label of the field and in its small list. */
export const RATE_UNIT: Record<RateKind, { label: string; short: string }> = {
  miesieczna: { label: "miesięcznie", short: "/ mies." },
  dzienna: { label: "dziennie", short: "/ dzień" },
  godzinowa: { label: "za godzinę", short: "/ godz." },
};

export interface MoneyProps {
  label: string;
  hint?: string;
  value: Money;
  onChange: (v: Money) => void;
  /** The B2B rate can be typed in euro or dollars - converted to złoty at the NBP mid rate. */
  currency?: Currency;
  rate?: FxRate | null;
  onCurrency?: (c: Currency) => void;
  /** Said under the field while the rate is missing. */
  fxNote?: string | null;
  /** A quiet remark under the field, e.g. a salary below the minimum wage. */
  note?: string | null;
  /** The B2B rate: its unit can be chosen (a month, a day, an hour). */
  rateKind?: RateKind;
  onRateKind?: (k: RateKind) => void;
}

export function MoneyField(props: MoneyProps & { explain: HintText }) {
  // The "?" sits outside the <label>, so a tap on it does not move the focus into the field.
  return (
    <div className="hinted">
      <MoneyInput {...props} />
      <Hint term={props.label} hint={props.explain} />
    </div>
  );
}

export function MoneyInput({ label, hint, value, onChange, currency = "PLN", rate = null, onCurrency, fxNote, note, rateKind, onRateKind }: MoneyProps) {
  const [text, setText] = useState<string | null>(null);
  // Without the rate the field stays in złoty.
  const fx = currency !== "PLN" && rate ? rate : null;
  const own = fx ? Math.round(toForeign(value, fx) / 100) * 100 : value;
  // Grosze typed in stay visible after leaving the field (the calculation uses them).
  const shown = text ?? (own % 100 ? formatZl(own) : zlWhole(own)).replace(/\s*zł$/, "");
  const typed = text === null ? null : parseZl(text);
  const toZl = (amount: Money) => (fx ? fromForeign(amount, fx) : amount);
  const tooBig = typed !== null && toZl(typed) > MONEY_MAX;
  const invalid = text !== null && (typed === null || tooBig);
  // The field's name is its label alone; the error and the notes below describe it (only while shown).
  const id = useId();
  const described = [
    invalid && `${id}-err`,
    fx !== null && !invalid && `${id}-fx`,
    !!fxNote && `${id}-fxnote`,
    !!note && !invalid && `${id}-note`,
  ].filter(Boolean).join(" ");
  return (
    <label className="money">
      <span className="money__label" id={`${id}-label`}>
        {label}
        {hint && <span className="money__hint"> ({hint})</span>}
      </span>
      <span className="money__box">
        <input
          inputMode="decimal"
          value={shown}
          aria-invalid={invalid}
          aria-labelledby={`${id}-label`}
          aria-describedby={described || undefined}
          onChange={(e) => {
            setText(e.target.value);
            const v = parseZl(e.target.value);
            if (v !== null && toZl(v) <= MONEY_MAX) onChange(toZl(v));
          }}
          onBlur={() => setText(null)}
        />
        {!onCurrency && <span className="money__unit">zł</span>}
        {onCurrency && (
        <select
          className="money__currency"
          aria-label={`Waluta: ${label}`}
          value={currency}
          onChange={(e) => {
            setText(null);
            onCurrency(e.target.value as Currency);
          }}
        >
          {(["PLN", "EUR", "USD"] as const).map((c) => (
            <option key={c} value={c}>
              {CURRENCY_SIGN[c]}
            </option>
          ))}
        </select>
        )}
        {rateKind && onRateKind && (
          <select
            className="money__currency"
            aria-label={`Za jaki czas: ${label}`}
            value={rateKind}
            onChange={(e) => {
              setText(null);
              onRateKind(e.target.value as RateKind);
            }}
          >
            {(Object.keys(RATE_UNIT) as RateKind[]).map((k) => (
              <option key={k} value={k}>
                {RATE_UNIT[k].short}
              </option>
            ))}
          </select>
        )}
      </span>
      <Reveal inline show={invalid}>
        <span className="money__error" id={`${id}-err`}>{tooBig ? `Najwyżej ${zlWhole(MONEY_MAX)}.` : "Wpisz kwotę cyframi, np. 12 000."}</span>
      </Reveal>
      <Reveal inline show={fx !== null && !invalid}>
        {() => (
          <span className="money__fx" id={`${id}-fx`}>
            = {zlWhole(value)} po kursie NBP z {dateShort(fx!.date)}
          </span>
        )}
      </Reveal>
      <Reveal inline show={!!fxNote}>
        <span className="money__fx" id={`${id}-fxnote`}>{fxNote}</span>
      </Reveal>
      <Reveal inline show={!!note && !invalid}>
        <span className="money__fx" id={`${id}-note`}>{note}</span>
      </Reveal>
    </label>
  );
}

export interface DerivedProps {
  label: string;
  hint?: string;
  explain: HintText;
  /** The computed amount in złoty; `null` = no amount is enough. */
  value: Money | null;
  currency?: Currency;
  rate?: FxRate | null;
  /** A quiet remark under the amount, e.g. a salary below the minimum wage. */
  note?: string | null;
  onTake: () => void;
}

/**
 * The amount the person does not know (plan A26): a result in place of the field, its digits
 * rolling like the answer, with "Wpisz kwotę" to type it again (from the computed amount).
 */
export function DerivedField({ label, hint, explain, value, currency = "PLN", rate = null, note, onTake }: DerivedProps) {
  const fx = currency !== "PLN" && rate ? rate : null;
  const id = useId();
  const shown = value === null ? null : zlWhole(fx ? Math.round(toForeign(value, fx) / 100) * 100 : value).replace(/\s*zł$/, "");
  return (
    <div className="hinted">
      <div className="money money--derived">
        <span className="money__label" id={id}>
          {label}
          {hint && <span className="money__hint"> ({hint})</span>}
        </span>
        <span className="money__box money__box--derived">
          <output className="money__out" aria-labelledby={id}>
            {shown === null ? "nie da się" : <Rolling text={shown} />}
          </output>
          <span className="money__unit">{fx ? CURRENCY_SIGN[currency] : "zł"}</span>
        </span>
        <span className="money__fx">
          Wyliczone: tyle samo na rękę i te same korzyści.
          {fx && value !== null && ` = ${zlWhole(value)} po kursie NBP z ${dateShort(fx.date)}.`}
        </span>
        <Reveal inline show={!!note}>
          <span className="money__fx">{note}</span>
        </Reveal>
        <button type="button" className="link money__take" onClick={onTake}>
          Wpisz kwotę
        </button>
      </div>
      <Hint term={label} hint={explain} />
    </div>
  );
}

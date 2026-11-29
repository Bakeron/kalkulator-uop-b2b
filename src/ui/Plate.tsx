/**
 * The result as the title block of a technical drawing (plan A31, B6 a): a few fields in a grid of
 * thin lines, each with a small name and its value - read at a glance instead of a paragraph.
 */
import type { ReactNode } from "react";

export interface PlateField {
  label: string;
  value: ReactNode;
  /** A short word after the value, e.g. "netto na fakturze". */
  unit?: ReactNode;
  /** Takes the whole width of the block. */
  wide?: boolean;
}

export default function Plate({ fields, label }: { fields: PlateField[]; label: string }) {
  return (
    <dl className="plate" aria-label={label}>
      {fields.map((f) => (
        <div key={f.label} className={f.wide ? "plate__field plate__field--wide" : "plate__field"}>
          <dt>{f.label}</dt>
          <dd>
            <span className="plate__value">{f.value}</span>
            {f.unit && <span className="plate__unit"> {f.unit}</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

// SPDX-License-Identifier: AGPL-3.0-or-later
// Every assumption with its value, source and check date; the ten edits and two appliance values can be changed.
// All texts are concept (B1) — laten controleren.
import { day, FIXED, ITEMS, type AssumptionKey } from '../app/assumptions';
import type { CalcResult } from '../app/calc';
import type { FieldErrors, FormState } from '../app/form';
import type { Sourced } from '../config/tariffs-2027';
import { Field } from './Field';

const SHORT_MONTHS = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
const RESOLUTION: Record<string, string> = {
  '15min': 'kwartierprijzen',
  '60min': 'uurprijzen',
  mixed: 'uurprijzen tot oktober 2025, daarna kwartierprijzen', // the day-ahead market moved to quarters on 1 Oct 2025
};
/** from inclusive, to exclusive (both YYYY-MM-01) -> 'dec 2024 t/m nov 2025' */
function months(from: string, to: string) {
  const [fy, fm] = from.split('-').map(Number);
  const [ty, tm] = to.split('-').map(Number);
  const [ly, lm] = tm === 1 ? [ty - 1, 12] : [ty, tm - 1];
  return `${SHORT_MONTHS[fm - 1]} ${fy} t/m ${SHORT_MONTHS[lm - 1]} ${ly}`;
}

function Source({ s }: { s: Sourced<unknown> }) {
  return (
    <>
      <a href={s.sourceUrl} rel="noopener">Bron</a>, gecontroleerd op {day(s.checkedOn)}.
    </>
  );
}

export function Assumptions({ form, errors, onEdit, result, open }: {
  form: FormState;
  errors: FieldErrors;
  onEdit: (key: AssumptionKey, value: string) => void;
  result?: CalcResult;
  /** Show the fields at once instead of behind the title. */
  open?: boolean;
}) {
  const valueOf = (k: AssumptionKey) => (k === 'washKwh' || k === 'dishKwh' ? form[k] : (form.edits[k] ?? ''));
  const idOf = (k: AssumptionKey) => (k === 'washKwh' || k === 'dishKwh' ? k : (`edits.${k}` as const));

  return (
    <details open={open} className="mt-8">
      <summary className="min-h-11 cursor-pointer py-2 text-xl font-bold">Alle aannames bekijken en aanpassen</summary>
      <p className="mt-2">Laat een veld leeg om met onze waarde te rekenen. Vul je eigen waarde in als je die weet.</p>
      {ITEMS.map((it) => (
        <Field
          key={it.key}
          id={idOf(it.key)}
          label={it.label}
          hint={<>Wij rekenen met {it.now}. <Source s={it.source} /></>}
          suffix={it.suffix}
          value={valueOf(it.key)}
          error={errors[idOf(it.key)]}
          onChange={(v) => onEdit(it.key, v)}
        />
      ))}

      <h3 className="mt-6 text-lg font-bold">Vaste waarden</h3>
      <ul className="mt-2">
        {FIXED.map((f) => (
          <li key={f.label} className="mt-2">
            {f.label}: {f.now} ({f.note}). <Source s={f.source} />
          </li>
        ))}
      </ul>

      {result && (
        <>
          <h3 className="mt-6 text-lg font-bold">Stroomprijzen waarmee we rekenen</h3>
          <ul className="mt-2 list-disc pl-6">
            {result.periods.map((p) => (
              <li key={p.from}>
                {months(p.from, p.to)}: {RESOLUTION[p.resolution] ?? p.resolution}.
                {p.filledDays.map((d) => ` ${day(d)} ontbrak; aangevuld met de dag ervoor.`).join('')}
              </li>
            ))}
          </ul>
        </>
      )}
    </details>
  );
}

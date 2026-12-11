// SPDX-License-Identifier: AGPL-3.0-or-later
// Every assumption with its value, source and check date; the ten edits and two appliance values can be changed.
// All texts are concept (B1) — laten controleren.
import type { CalcResult } from '../app/calc';
import type { EditKey, FieldErrors, FormState } from '../app/form';
import { EDIT_LABELS } from '../app/format';
import { BATTERY, DYNAMIC_DEFAULT, FEED_IN_COST, FLEX_DEFAULT, TAX, type Sourced } from '../config/tariffs-2027';
import { Field } from './Field';

export type AssumptionKey = EditKey | 'washKwh' | 'dishKwh';

const nl = (n: number, digits = 0) => n.toLocaleString('nl-NL', { minimumFractionDigits: digits, maximumFractionDigits: Math.max(digits, 3) });
const eur = (n: number, digits = 0) => `€ ${nl(n, digits)}`;
const between = (lo: string, hi: string) => `tussen ${lo} en ${hi}`;
const pct = (n: number) => `${nl(n * 100)} %`;
const day = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('nl-NL', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** What each item is now, where that comes from, and the unit the user types in. */
const ITEMS: { key: AssumptionKey; label: string; now: string; source: Sourced<unknown>; suffix: string }[] = [
  { key: 'feedInCost', label: capital(EDIT_LABELS.feedInCost), now: `${between(eur(FEED_IN_COST.value.low, 2), eur(FEED_IN_COST.value.high, 2))} per kWh`, source: FEED_IN_COST, suffix: '€/kWh' },
  { key: 'energyTax', label: capital(EDIT_LABELS.energyTax), now: `${eur(TAX.energyTaxPerKwh.value, 2)} per kWh, zonder btw`, source: TAX.energyTaxPerKwh, suffix: '€/kWh' },
  { key: 'dynamicMarkup', label: capital(EDIT_LABELS.dynamicMarkup), now: `${eur(DYNAMIC_DEFAULT.markupPerKwh.value, 2)} per kWh, zonder btw`, source: DYNAMIC_DEFAULT.markupPerKwh, suffix: '€/kWh' },
  { key: 'dynamicFeedInFee', label: capital(EDIT_LABELS.dynamicFeedInFee), now: `${eur(DYNAMIC_DEFAULT.feedInFeePerKwh.value, 2)} per kWh`, source: DYNAMIC_DEFAULT.feedInFeePerKwh, suffix: '€/kWh' },
  { key: 'dynamicFixed', label: capital(EDIT_LABELS.dynamicFixed), now: `${eur(DYNAMIC_DEFAULT.fixedPerYear.value)} per jaar`, source: DYNAMIC_DEFAULT.fixedPerYear, suffix: '€ per jaar' },
  { key: 'batteryPrice5', label: capital(EDIT_LABELS.batteryPrice5), now: between(eur(BATTERY.price[5].value.low), eur(BATTERY.price[5].value.high)), source: BATTERY.price[5], suffix: '€' },
  { key: 'batteryPrice10', label: capital(EDIT_LABELS.batteryPrice10), now: between(eur(BATTERY.price[10].value.low), eur(BATTERY.price[10].value.high)), source: BATTERY.price[10], suffix: '€' },
  { key: 'roundTrip', label: capital(EDIT_LABELS.roundTrip), now: `${between(nl(BATTERY.roundTrip.value.low * 100), nl(BATTERY.roundTrip.value.high * 100))} %`, source: BATTERY.roundTrip, suffix: '%' },
  { key: 'lifetimeYears', label: capital(EDIT_LABELS.lifetimeYears), now: `${between(nl(BATTERY.lifetimeYears.value.low), nl(BATTERY.lifetimeYears.value.high))} jaar`, source: BATTERY.lifetimeYears, suffix: 'jaar' },
  { key: 'batteryPriceDrop', label: capital(EDIT_LABELS.batteryPriceDrop), now: `${pct(BATTERY.priceDrop.value)} per jaar`, source: BATTERY.priceDrop, suffix: '% per jaar' },
  { key: 'washKwh', label: 'Verbruik per wasbeurt', now: `${nl(FLEX_DEFAULT.washKwh.value, 1)} kWh`, source: FLEX_DEFAULT.washKwh, suffix: 'kWh' },
  { key: 'dishKwh', label: 'Verbruik per vaatwasbeurt', now: `${nl(FLEX_DEFAULT.dishKwh.value, 1)} kWh`, source: FLEX_DEFAULT.dishKwh, suffix: 'kWh' },
];

const FIXED: { label: string; now: string; source: Sourced<number>; note: string }[] = [
  { label: 'Btw op stroom', now: pct(TAX.vat.value), source: TAX.vat, note: 'wettelijk tarief' },
  { label: 'Vermindering energiebelasting per jaar', now: eur(TAX.taxRefundPerYear.value, 2), source: TAX.taxRefundPerYear, note: 'verandert de besparing niet' },
  { label: 'Terugleververgoeding: deel van de kale stroomprijs', now: pct(TAX.minFeedInShare.value), source: TAX.minFeedInShare, note: 'wettelijk minimum' },
];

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

export function Assumptions({ form, errors, onEdit, result }: {
  form: FormState;
  errors: FieldErrors;
  onEdit: (key: AssumptionKey, value: string) => void;
  result?: CalcResult;
}) {
  const valueOf = (k: AssumptionKey) => (k === 'washKwh' || k === 'dishKwh' ? form[k] : (form.edits[k] ?? ''));
  const idOf = (k: AssumptionKey) => (k === 'washKwh' || k === 'dishKwh' ? k : (`edits.${k}` as const));

  return (
    <details className="mt-8">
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

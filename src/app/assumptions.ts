// SPDX-License-Identifier: AGPL-3.0-or-later
// Every assumption in words: its name, what it is now and where that comes from. Used by the panel on /bereken and by /open.
// A changed value also needs a line in CHANGELOG-assumptions.md (a test checks that).
import { BATTERY, DYNAMIC_DEFAULT, FEED_IN_COST, FIXED_DEFAULT, FLEX_DEFAULT, GRID_OPERATORS, TAX, TIE_THRESHOLD, type Sourced } from '../config/tariffs-2027';
import type { EditKey } from './form';
import { EDIT_LABELS } from './format';

export type AssumptionKey = EditKey | 'washKwh' | 'dishKwh';

const nl = (n: number, digits = 0) => n.toLocaleString('nl-NL', { minimumFractionDigits: digits, maximumFractionDigits: Math.max(digits, 3) });
const eur = (n: number, digits = 0) => `€ ${nl(n, digits)}`;
const between = (lo: string, hi: string) => `tussen ${lo} en ${hi}`;
const pct = (n: number) => `${nl(n * 100)} %`;
export const day = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('nl-NL', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** What each item is now, where that comes from, and the unit the user types in. */
export const ITEMS: { key: AssumptionKey; label: string; now: string; source: Sourced<unknown>; suffix: string }[] = [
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

export const FIXED: { label: string; now: string; source: Sourced<number>; note: string }[] = [
  { label: 'Btw op stroom', now: pct(TAX.vat.value), source: TAX.vat, note: 'wettelijk tarief' },
  { label: 'Vermindering energiebelasting per jaar', now: eur(TAX.taxRefundPerYear.value, 2), source: TAX.taxRefundPerYear, note: 'verandert de besparing niet' },
  { label: 'Terugleververgoeding: deel van de kale stroomprijs', now: pct(TAX.minFeedInShare.value), source: TAX.minFeedInShare, note: 'wettelijk minimum' },
];

/** Only on /open: what the form starts with, and the values nobody can change. */
export const OTHER: { label: string; now: string; source: Sourced<unknown> }[] = [
  { label: 'Stroomprijs normaal tarief (vast contract)', now: `${eur(FIXED_DEFAULT.normalPerKwh.value, 2)} per kWh`, source: FIXED_DEFAULT.normalPerKwh },
  { label: 'Stroomprijs daltarief (vast contract)', now: `${eur(FIXED_DEFAULT.dalPerKwh.value, 2)} per kWh`, source: FIXED_DEFAULT.dalPerKwh },
  { label: 'Terugleververgoeding (vast contract)', now: `${eur(FIXED_DEFAULT.feedInPerKwh.value, 2)} per kWh`, source: FIXED_DEFAULT.feedInPerKwh },
  { label: 'Vaste leveringskosten (vast contract)', now: `${eur(FIXED_DEFAULT.fixedPerYear.value)} per jaar`, source: FIXED_DEFAULT.fixedPerYear },
  { label: 'Vermogen van een batterij van 5 kWh', now: `${nl(BATTERY.sizes[5].powerKw.value, 1)} kW`, source: BATTERY.sizes[5].powerKw },
  { label: 'Vermogen van een batterij van 10 kWh', now: `${nl(BATTERY.sizes[10].powerKw.value, 1)} kW`, source: BATTERY.sizes[10].powerKw },
  { label: 'Verschil dat we te klein vinden voor een advies', now: `minder dan ${eur(TIE_THRESHOLD.value)} per jaar`, source: TIE_THRESHOLD },
  ...GRID_OPERATORS.map((o) => ({ label: `Daltarief bij ${o.name}`, now: o.source.value.replace(/^dal /, ''), source: o.source })),
];

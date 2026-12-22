// SPDX-License-Identifier: AGPL-3.0-or-later
// The quick-estimate form: Dutch number parsing and validation into the engine's RunInput.
// All messages are concept texts (B1) — laten controleren.
import { DYNAMIC_DEFAULT, FIXED_DEFAULT, FLEX_DEFAULT, GRID_OPERATORS } from '../config/tariffs-2027';
import type { Edits, Orientation, RunInput } from '../engine';
import { HOLIDAY_DAYS } from '../engine/holidays';
import type { Usage } from './upload';

export type EditKey = keyof Edits;

export interface FormState {
  source: 'jaarafrekening' | 'bestand';
  importNormal: string;
  importDal: string;
  exportKwh: string;
  kWp: string;
  panels: string;
  wpPerPanel: string;
  orientation: Orientation;
  contractKind: 'vast' | 'dynamisch';
  normalPerKwh: string;
  dalPerKwh: string;
  feedInPerKwh: string;
  fixedPerYear: string;
  dalMode: string; // a grid operator id, 'een' or 'eigen'
  dalStart: string;
  dalEnd: string;
  dalWeekends: boolean;
  dalHolidays: boolean;
  washesPerWeek: string;
  dishwasherDaytime: boolean;
  dishPerWeek: string;
  evKwhPerWeek: string;
  evHomeDaytime: boolean;
  washKwh: string;
  dishKwh: string;
  edits: Partial<Record<EditKey, string>>;
}

export type FieldErrors = Partial<Record<Exclude<keyof FormState, 'edits'> | `edits.${EditKey}` | 'csvFile', string>>;

/** Dutch decimal text: '0,27' and '0.27' as decimals; a point before groups of three digits is a thousands separator. */
export function parseDecimal(s: string): number | null {
  const t = s.replace(/[€\s ]/g, '');
  let n: string;
  if (/^-?\d+$/.test(t)) n = t;
  else if (/^-?\d{1,3}(\.\d{3})+,\d+$/.test(t)) n = t.replaceAll('.', '').replace(',', '.');
  else if (/^-?\d+,\d+$/.test(t)) n = t.replace(',', '.');
  else if (/^-?[1-9]\d{0,2}(\.\d{3})+$/.test(t)) n = t.replaceAll('.', ''); // '3.500' is three thousand five hundred
  else if (/^-?\d+\.\d+$/.test(t)) n = t;
  else return null;
  return Number(n);
}

const dutch = (v: number) => String(v).replace('.', ',');

export function defaultForm(): FormState {
  return {
    source: 'jaarafrekening',
    importNormal: '',
    importDal: '',
    exportKwh: '',
    kWp: '',
    panels: '',
    wpPerPanel: '',
    orientation: 'south',
    contractKind: 'vast',
    normalPerKwh: dutch(FIXED_DEFAULT.normalPerKwh.value),
    dalPerKwh: dutch(FIXED_DEFAULT.dalPerKwh.value),
    feedInPerKwh: dutch(FIXED_DEFAULT.feedInPerKwh.value),
    fixedPerYear: dutch(FIXED_DEFAULT.fixedPerYear.value),
    dalMode: GRID_OPERATORS[0].id,
    dalStart: '23:00',
    dalEnd: '07:00',
    dalWeekends: true,
    dalHolidays: true,
    washesPerWeek: '3',
    dishwasherDaytime: true,
    dishPerWeek: '5',
    evKwhPerWeek: '0',
    evHomeDaytime: false,
    washKwh: dutch(FLEX_DEFAULT.washKwh.value),
    dishKwh: dutch(FLEX_DEFAULT.dishKwh.value),
    edits: {},
  };
}

/** How each edit is entered: unit for the message, valid range as entered, and the factor to the engine's unit. */
const EDIT_RULES: Record<EditKey, { min: number; max: number; factor: number; hint: string }> = {
  feedInCost: { min: 0, max: 2, factor: 1, hint: 'een bedrag in euro per kWh, bijvoorbeeld 0,08' },
  roundTrip: { min: 50, max: 100, factor: 0.01, hint: 'een percentage tussen 50 en 100, bijvoorbeeld 90' },
  batteryPrice5: { min: 0, max: 50_000, factor: 1, hint: 'een bedrag in euro, bijvoorbeeld 4000' },
  batteryPrice10: { min: 0, max: 50_000, factor: 1, hint: 'een bedrag in euro, bijvoorbeeld 7000' },
  dynamicMarkup: { min: 0, max: 2, factor: 1, hint: 'een bedrag in euro per kWh, bijvoorbeeld 0,02' },
  energyTax: { min: 0, max: 2, factor: 1, hint: 'een bedrag in euro per kWh, bijvoorbeeld 0,09' },
  lifetimeYears: { min: 1, max: 40, factor: 1, hint: 'een aantal jaren tussen 1 en 40, bijvoorbeeld 12' },
  batteryPriceDrop: { min: 0, max: 50, factor: 0.01, hint: 'een percentage tussen 0 en 50, bijvoorbeeld 8' },
  dynamicFeedInFee: { min: 0, max: 2, factor: 1, hint: 'een bedrag in euro per kWh, bijvoorbeeld 0,015' },
  dynamicFixed: { min: 0, max: 2000, factor: 1, hint: 'een bedrag in euro per jaar, bijvoorbeeld 72' },
};

/** `usage`: the meter file that was read, if any. It only counts when the form says to use a file. */
export function validate(f: FormState, usage?: Usage | null): { ok: true; input: RunInput } | { ok: false; errors: FieldErrors } {
  const errors: FieldErrors = {};

  /** A number in [min, max], or an error. `ask` is the "Vul … in" sentence for an empty field. */
  const num = (key: keyof FieldErrors, raw: string, min: number, max: number, ask: string): number => {
    if (raw.trim() === '') {
      errors[key] = ask;
      return NaN;
    }
    const v = parseDecimal(raw);
    if (v === null) errors[key] = `Dit is geen getal. ${ask}`;
    else if (v < min || v > max) errors[key] = `Vul een getal in tussen ${dutch(min)} en ${dutch(max)}.`;
    return v ?? NaN;
  };
  const euroPerKwh = (key: keyof FieldErrors, raw: string, label: string): number => {
    const v = parseDecimal(raw);
    if (v !== null && v > 2) {
      errors[key] = `Vul het bedrag in euro's in, bijvoorbeeld 0,27 (niet 27 cent).`;
      return NaN;
    }
    return num(key, raw, 0, 2, `Vul ${label} in, zoals op je contract. Bijvoorbeeld 0,27.`);
  };
  const quarter = (key: 'dalStart' | 'dalEnd', raw: string): number => {
    const m = /^(\d{1,2})[:.](\d{2})$/.exec(raw.trim());
    const min = m ? Number(m[1]) * 60 + Number(m[2]) : NaN;
    if (!m || Number(m[1]) > 23 || Number(m[2]) % 15 !== 0) {
      errors[key] = 'Kies een tijd per kwartier, bijvoorbeeld 23:00 of 22:30.';
    }
    return min;
  };

  const een = f.dalMode === 'een';
  const file = f.source === 'bestand';
  if (file && !usage) errors.csvFile = 'Kies eerst het bestand van je slimme meter, of vul je jaarafrekening in.';
  const importNormalKwh = file ? (usage?.importKwh ?? NaN) : num('importNormal', f.importNormal, 0, 100_000,
    'Vul je stroomverbruik in, zoals op je jaarafrekening. Bijvoorbeeld 2500.');
  // with one rate the field is hidden, so a value typed before must not count
  const importDalKwh = een || file ? 0 : num('importDal', f.importDal, 0, 100_000,
    'Vul je verbruik in het daltarief in, zoals op je jaarafrekening. Bijvoorbeeld 1500.');
  const exportKwh = file ? (usage?.exportKwh ?? NaN) : num('exportKwh', f.exportKwh, 0, 100_000,
    'Vul in hoeveel stroom je teruglevert, zoals op je jaarafrekening. Bijvoorbeeld 3000.');

  let kWp: number;
  if (f.kWp.trim() === '' && f.panels.trim() !== '' && f.wpPerPanel.trim() !== '') {
    const panels = num('panels', f.panels, 0, 200, 'Vul het aantal panelen in. Bijvoorbeeld 12.');
    const wp = num('wpPerPanel', f.wpPerPanel, 0, 1000, 'Vul het vermogen per paneel in. Bijvoorbeeld 400.');
    kWp = (panels * wp) / 1000;
    if (kWp > 50) errors.kWp = 'Samen is dat meer dan 50 kWp. Controleer het aantal panelen en het vermogen per paneel.';
  } else {
    kWp = num('kWp', f.kWp, 0, 50,
      'Vul het vermogen van je panelen in (kWp), of het aantal panelen en het vermogen per paneel. Bijvoorbeeld 4,5.');
  }

  let contract: RunInput['contract'];
  if (f.contractKind === 'dynamisch') {
    contract = {
      kind: 'dynamic',
      markupPerKwh: DYNAMIC_DEFAULT.markupPerKwh.value,
      feedInFeePerKwh: DYNAMIC_DEFAULT.feedInFeePerKwh.value,
      fixedPerYear: DYNAMIC_DEFAULT.fixedPerYear.value,
    };
  } else {
    const normalPerKwh = euroPerKwh('normalPerKwh', f.normalPerKwh, 'je stroomprijs (normaal tarief)');
    contract = {
      kind: 'fixed',
      normalPerKwh,
      dalPerKwh: een ? normalPerKwh : euroPerKwh('dalPerKwh', f.dalPerKwh, 'je stroomprijs in het daltarief'),
      feedInPerKwh: euroPerKwh('feedInPerKwh', f.feedInPerKwh, 'je terugleververgoeding'),
      feedInCostPerKwh: 0, // run() takes feed-in costs from the assumptions (edits.feedInCost)
      fixedPerYear: num('fixedPerYear', f.fixedPerYear, 0, 2000,
        'Vul je vaste leveringskosten per jaar in. Bijvoorbeeld 90.'),
    };
  }

  let dal: RunInput['dal'];
  if (een) dal = 'een';
  else if (f.dalMode === 'eigen') {
    dal = {
      startMin: quarter('dalStart', f.dalStart),
      endMin: quarter('dalEnd', f.dalEnd),
      weekends: f.dalWeekends,
      holidays: f.dalHolidays ? HOLIDAY_DAYS : [],
    };
  } else {
    const op = GRID_OPERATORS.find((o) => o.id === f.dalMode);
    dal = op?.dal ?? 'nacht';
  }

  const flex = {
    washesPerWeek: num('washesPerWeek', f.washesPerWeek, 0, 21, 'Vul in hoe vaak je per week wast. Bijvoorbeeld 3.'),
    washKwh: num('washKwh', f.washKwh, 0, 5, 'Vul het verbruik per wasbeurt in. Bijvoorbeeld 0,9.'),
    dishwasherDaytime: f.dishwasherDaytime,
    dishPerWeek: num('dishPerWeek', f.dishPerWeek, 0, 21, 'Vul in hoe vaak de vaatwasser per week draait. Bijvoorbeeld 5.'),
    dishKwh: num('dishKwh', f.dishKwh, 0, 5, 'Vul het verbruik per vaatwasbeurt in. Bijvoorbeeld 1.'),
    evKwhPerWeek: num('evKwhPerWeek', f.evKwhPerWeek, 0, 500,
      'Vul in hoeveel kWh je auto per week laadt. Heb je geen elektrische auto? Vul 0 in.'),
    evHomeDaytime: f.evHomeDaytime,
  };
  // rough yearly use: imports plus what the panels make beyond the feed-in (about 1,000 kWh per kWp)
  const roughUse = importNormalKwh + importDalKwh + Math.max(0, kWp * 1000 - exportKwh);
  if (!errors.evKwhPerWeek && flex.evKwhPerWeek * 52 > roughUse) {
    errors.evKwhPerWeek = 'Zo veel laden is meer dan je hele verbruik. Controleer de kWh per week, of je jaarverbruik.';
  }

  const edits: Partial<Edits> = {};
  for (const [k, raw] of Object.entries(f.edits) as [EditKey, string | undefined][]) {
    if (raw === undefined || raw.trim() === '') continue;
    const rule = EDIT_RULES[k];
    const v = parseDecimal(raw);
    if (v === null || v < rule.min || v > rule.max) errors[`edits.${k}`] = `Vul ${rule.hint} in.`;
    else edits[k] = v * rule.factor;
  }

  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    input: {
      quick: { importNormalKwh, importDalKwh, exportKwh, kWp, orientation: f.orientation },
      ...(file && usage ? { measured: usage.measured } : {}),
      contract,
      dal,
      flex,
      ...(Object.keys(edits).length ? { edits } : {}),
    },
  };
}

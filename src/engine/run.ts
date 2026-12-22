// SPDX-License-Identifier: AGPL-3.0-or-later
// One entry point: a quick-estimate form plus the data files -> the five option cards and the verdict.
import { BATTERY, DAL_PRESETS, DYNAMIC_DEFAULT, FEED_IN_COST, SHIFT_WINDOWS, TAX, TIE_THRESHOLD } from '../config/tariffs-2027';
import { dalMask, type Contract, type DalWindow, type DynamicContract } from './bill';
import { HOLIDAY_DAYS } from './holidays';
import type { Household } from './options';
import { buildProfiles, measuredProfiles, type Measured, type Orientation, type QuickInput } from './profile';
import { evaluate, type Assumptions, type Range } from './scenarios';
import type { Flex } from './shift';
import { SLOTS, SLOTS_PER_DAY, weekdaysOf, type Series } from './time';

export interface RunData {
  prices: [Series, Series, Series]; // €/kWh excl. VAT, p0 = newest period
  pricesThrough: string; // 'YYYY-MM', last month of p0
  loadFractions: Series; // sums to 1
  solarPerKwp: Record<Orientation, Series>; // kWh per kWp per quarter-hour
}

/** Values the user changed in the assumptions panel. Each replaces both ends of its range. */
export interface Edits {
  feedInCost: number;
  roundTrip: number;
  batteryPrice5: number;
  batteryPrice10: number;
  dynamicMarkup: number;
  energyTax: number;
  lifetimeYears: number;
  batteryPriceDrop: number;
  dynamicFeedInFee: number;
  dynamicFixed: number;
}

export interface RunInput {
  quick: QuickInput;
  /** A smart-meter file. It replaces the yearly import and export in `quick`, which then only gives the panels. */
  measured?: Measured;
  /** The current contract. A fixed contract's feed-in cost is not read: it comes from the range or `edits.feedInCost`. */
  contract: Contract;
  dal: keyof typeof DAL_PRESETS | 'een' | DalWindow;
  flex: Flex;
  edits?: Partial<Edits>;
}

export interface RunOutput extends ReturnType<typeof evaluate> {
  pricesThrough: string;
  pvScaled: boolean;
  measured: Measured['resolution'] | null;
  usedEdits: (keyof Edits)[];
  /** The yearly average day: load and PV in kW per quarter-hour, 96 values each. */
  day: { load: number[]; pv: number[] };
}

// The load profile is shaped on the 2027 calendar, so off-peak weekends and holidays use 2027 too.
// shortcut: a meter file gets its own weekends but the 2027 holidays; add its year's holidays if those few days matter
const WEEKDAYS_2027 = weekdaysOf('2027-01-01');

/** The off-peak mask run() bills with; the load-profile build checks it against Het Normo's own calendar. */
export function dalFor(dal: RunInput['dal'], weekdays = WEEKDAYS_2027): Uint8Array {
  if (dal === 'een') return new Uint8Array(SLOTS);
  const w: DalWindow = typeof dal === 'string' ? { ...DAL_PRESETS[dal], holidays: HOLIDAY_DAYS } : dal;
  return dalMask(w, weekdays);
}

/** Mean over the year of each quarter-hour of the day, in kW (kWh per quarter x 4). */
function averageDay(s: Series): number[] {
  const out = new Array<number>(SLOTS_PER_DAY).fill(0);
  for (let i = 0; i < SLOTS; i++) out[i % SLOTS_PER_DAY] += (s[i] * 4 * SLOTS_PER_DAY) / SLOTS;
  return out;
}

export function run(input: RunInput, data: RunData): RunOutput {
  const edits = input.edits ?? {};
  // with a dynamic contract now, a feed-in cost edit reaches nothing (options.ts) and the fixed costs are the
  // same for every option: neither is reported
  const idle: (keyof Edits)[] = input.contract.kind === 'dynamic' ? ['feedInCost', 'dynamicFixed'] : [];
  const usedEdits = (Object.keys(edits) as (keyof Edits)[]).filter((k) => edits[k] !== undefined && !idle.includes(k));
  const withEdits = (c: DynamicContract): DynamicContract => ({
    kind: 'dynamic',
    markupPerKwh: edits.dynamicMarkup ?? c.markupPerKwh,
    feedInFeePerKwh: edits.dynamicFeedInFee ?? c.feedInFeePerKwh,
    fixedPerYear: edits.dynamicFixed ?? c.fixedPerYear,
  });
  const range = (r: Range, edit: number | undefined): Range => (edit === undefined ? r : { low: edit, high: edit });

  const m = input.measured;
  const { load, pv, pvScaled } = m ? measuredProfiles(input.quick, m, data) : buildProfiles(input.quick, data);
  const household: Household = {
    load,
    pv,
    current: input.contract.kind === 'dynamic' ? withEdits(input.contract) : input.contract, // "één tarief": the dal mask is empty, so every kWh is billed at the normal rate
    dynamicOffer: withEdits({
      kind: 'dynamic',
      markupPerKwh: DYNAMIC_DEFAULT.markupPerKwh.value,
      feedInFeePerKwh: DYNAMIC_DEFAULT.feedInFeePerKwh.value,
      fixedPerYear: DYNAMIC_DEFAULT.fixedPerYear.value,
    }),
    flex: input.flex,
    windows: SHIFT_WINDOWS,
    dal: dalFor(input.dal, m && weekdaysOf(m.firstLocalDate)),
  };
  const assumptions: Assumptions = {
    spots: data.prices,
    tax: {
      energyTaxPerKwh: edits.energyTax ?? TAX.energyTaxPerKwh.value,
      vat: TAX.vat.value,
      taxRefundPerYear: TAX.taxRefundPerYear.value,
      minFeedInShare: TAX.minFeedInShare.value,
    },
    feedInCost: range(FEED_IN_COST.value, edits.feedInCost),
    roundTrip: range(BATTERY.roundTrip.value, edits.roundTrip),
    batteryPrice: {
      5: range(BATTERY.price[5].value, edits.batteryPrice5),
      10: range(BATTERY.price[10].value, edits.batteryPrice10),
    },
    lifetimeYears: range(BATTERY.lifetimeYears.value, edits.lifetimeYears),
    batteryPriceDrop: edits.batteryPriceDrop ?? BATTERY.priceDrop.value,
    tieThreshold: TIE_THRESHOLD.value,
  };
  return {
    ...evaluate(household, assumptions),
    pricesThrough: data.pricesThrough,
    pvScaled,
    measured: m?.resolution ?? null,
    usedEdits,
    day: { load: averageDay(load), pv: averageDay(pv) },
  };
}

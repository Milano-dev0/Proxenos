// SPDX-License-Identifier: AGPL-3.0-or-later
// One entry point: a quick-estimate form plus the data files -> the five option cards and the verdict.
import { BATTERY, DAL_PRESETS, DYNAMIC_DEFAULT, FEED_IN_COST, HOLIDAYS_2027, SHIFT_WINDOWS, TAX, TIE_THRESHOLD } from '../config/tariffs-2027';
import { dalMask, type Contract, type DalWindow } from './bill';
import type { Household } from './options';
import { buildProfiles, type Orientation, type QuickInput } from './profile';
import { evaluate, type Assumptions, type Range } from './scenarios';
import type { Flex } from './shift';
import { slotIndex, SLOTS, SLOTS_PER_DAY, weekdaysOf, type Series } from './time';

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
}

export interface RunInput {
  quick: QuickInput;
  /** The current contract. A fixed contract's feed-in cost is not read: it comes from the range or `edits.feedInCost`. */
  contract: Contract;
  dal: keyof typeof DAL_PRESETS | 'een' | DalWindow;
  flex: Flex;
  edits?: Partial<Edits>;
}

export interface RunOutput extends ReturnType<typeof evaluate> {
  pricesThrough: string;
  pvScaled: boolean;
  usedEdits: (keyof Edits)[];
}

// The load profile is shaped on the 2027 calendar, so off-peak weekends and holidays use 2027 too.
const WEEKDAYS_2027 = weekdaysOf('2027-01-01');
const HOLIDAY_DAYS = HOLIDAYS_2027.value.map(([m, d]) => slotIndex(m, d, 0) / SLOTS_PER_DAY);

/** The off-peak mask run() bills with; the load-profile build checks it against Het Normo's own calendar. */
export function dalFor(dal: RunInput['dal']): Uint8Array {
  if (dal === 'een') return new Uint8Array(SLOTS);
  const w: DalWindow = typeof dal === 'string' ? { ...DAL_PRESETS[dal], holidays: HOLIDAY_DAYS } : dal;
  return dalMask(w, WEEKDAYS_2027);
}

export function run(input: RunInput, data: RunData): RunOutput {
  const edits = input.edits ?? {};
  const usedEdits = (Object.keys(edits) as (keyof Edits)[]).filter((k) => edits[k] !== undefined);
  const range = (r: Range, edit: number | undefined): Range => (edit === undefined ? r : { low: edit, high: edit });

  const { load, pv, pvScaled } = buildProfiles(input.quick, data);
  const household: Household = {
    load,
    pv,
    current: input.contract, // "één tarief": the dal mask is empty, so every kWh is billed at the normal rate
    dynamicOffer: {
      kind: 'dynamic',
      markupPerKwh: edits.dynamicMarkup ?? DYNAMIC_DEFAULT.markupPerKwh.value,
      feedInFeePerKwh: DYNAMIC_DEFAULT.feedInFeePerKwh.value,
      fixedPerYear: DYNAMIC_DEFAULT.fixedPerYear.value,
    },
    flex: input.flex,
    windows: SHIFT_WINDOWS,
    dal: dalFor(input.dal),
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
    lifetimeYears: BATTERY.lifetimeYears.value,
    batteryPriceDrop: BATTERY.priceDrop.value,
    tieThreshold: TIE_THRESHOLD.value,
  };
  return { ...evaluate(household, assumptions), pricesThrough: data.pricesThrough, pvScaled, usedEdits };
}

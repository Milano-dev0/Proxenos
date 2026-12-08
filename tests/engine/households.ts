// SPDX-License-Identifier: AGPL-3.0-or-later
// Hand-calculated example households (see docs/engine-examples.md).
import type { DynamicContract, FixedContract } from '../../src/engine/bill';
import type { Household, RunParams } from '../../src/engine/options';
import type { Assumptions } from '../../src/engine/scenarios';
import { DAYS, SLOTS, SLOTS_PER_DAY, series, type Series } from '../../src/engine/time';

/** A series with `perSlot(slotOfDay)` repeated every day. */
export function daily(perSlot: (q: number) => number): Series {
  const s = series();
  for (let d = 0; d < DAYS; d++) for (let q = 0; q < SLOTS_PER_DAY; q++) s[d * SLOTS_PER_DAY + q] = perSlot(q);
  return s;
}

export const sum = (s: Series) => s.reduce((a, b) => a + b, 0);
export const daySum = (s: Series, day: number) =>
  sum(s.subarray(day * SLOTS_PER_DAY, (day + 1) * SLOTS_PER_DAY));

/** H1: 0.1 kWh load every quarter; 0.3 kWh PV in slots 40-55 (10:00-13:45). */
export const h1 = () => ({
  load: daily(() => 0.1),
  pv: daily((q) => (q >= 40 && q <= 55 ? 0.3 : 0)),
});

export const fixedOneRate: FixedContract = {
  kind: 'fixed',
  normalPerKwh: 0.3,
  dalPerKwh: 0.3,
  feedInPerKwh: 0.05,
  feedInCostPerKwh: 0.1,
  fixedPerYear: 0,
};
export const dynamicOffer: DynamicContract = { kind: 'dynamic', markupPerKwh: 0.02, feedInFeePerKwh: 0.01, fixedPerYear: 0 };

/** H1 as a full household: one-rate fixed contract, daily wash + dishwasher that may run in daytime. */
export const h1Household = (current: FixedContract | DynamicContract = fixedOneRate): Household => ({
  ...h1(),
  current,
  dynamicOffer,
  flex: { washesPerWeek: 7, washKwh: 1, dishwasherDaytime: true, dishPerWeek: 7, dishKwh: 1, evKwhPerWeek: 0, evHomeDaytime: false },
  windows: { fromMin: 19 * 60, toMin: 22 * 60, dayStartMin: 7 * 60, dayEndMin: 19 * 60 },
  dal: new Uint8Array(SLOTS),
});

export const params = (over: Partial<RunParams> = {}): RunParams => ({
  spot: series(0.1),
  tax: { energyTaxPerKwh: 0.1, vat: 0.21, taxRefundPerYear: 0, minFeedInShare: 0.5 },
  feedInCostPerKwh: 0.1,
  roundTrip: 0.9,
  batteryCostPerYear: { 5: 0, 10: 0 },
  batteryPrice: { 5: 5000, 10: 7000 },
  batteryPriceDrop: 0.1,
  ...over,
});

/** Test assumptions: flat 0.20 €/kWh in all three price periods. */
const flat = (v: number) => series(v);
export const assumptions = (over: Partial<Assumptions> = {}): Assumptions => ({
  spots: [flat(0.2), flat(0.2), flat(0.2)],
  tax: { energyTaxPerKwh: 0.1, vat: 0.21, taxRefundPerYear: 0, minFeedInShare: 0.5 },
  feedInCost: { low: 0.05, high: 0.1 },
  roundTrip: { low: 0.85, high: 0.92 },
  batteryPrice: { 5: { low: 5000, high: 7000 }, 10: { low: 8000, high: 11000 } },
  lifetimeYears: { low: 10, high: 15 },
  batteryPriceDrop: 0.1,
  tieThreshold: 25,
  ...over,
});

/**
 * Node stand-in for the design's budget (3 s on a 4x throttled CPU, measured in the browser tests).
 * A run takes ~450 ms in plain Node but 750-950 ms under Vitest, both locally and on CI runners, so this
 * only guards against a big slowdown. The real budget is e2e/speed.spec.ts.
 */
export const SPEED_LIMIT_MS = 1500;

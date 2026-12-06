// SPDX-License-Identifier: AGPL-3.0-or-later
// Hand-calculated example households (see docs/engine-examples.md).
import { DAYS, SLOTS_PER_DAY, series, type Series } from '../../src/engine/time';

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

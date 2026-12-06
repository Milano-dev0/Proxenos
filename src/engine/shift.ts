// SPDX-License-Identifier: AGPL-3.0-or-later
import { DAYS, SLOTS_PER_DAY, type Series } from './time';

export interface Flex {
  washesPerWeek: number;
  washKwh: number;
  dishwasherDaytime: boolean;
  dishPerWeek: number;
  dishKwh: number;
  evKwhPerWeek: number;
  evHomeDaytime: boolean;
}

/** Minutes of the day: the evening the load is taken from, and the daytime it may go to. */
export interface ShiftWindows {
  fromMin: number; // e.g. 19:00
  toMin: number; // e.g. 22:00
  dayStartMin: number; // e.g. 07:00
  dayEndMin: number; // e.g. 19:00
}

const BLOCK = 4; // 1-hour block per appliance

/**
 * Move flexible appliance energy from the evening into the daytime hour of the same day where it costs least:
 * energy covered by PV surplus costs the export value it no longer earns (`unit.exp`), the rest the import
 * rate of that slot (`unit.imp`, so dal and dynamic prices count). Returns a new series; the total is unchanged.
 * ponytail: weekly counts spread evenly as fractional energy per day; upgrade: discrete cycles on chosen days
 */
export function shiftLoad(load: Series, pv: Series, flex: Flex, w: ShiftWindows, unit: { imp: Series; exp: Series }): Series {
  const out = load.slice();
  const perDay = [
    (flex.washesPerWeek * flex.washKwh) / 7,
    flex.dishwasherDaytime ? (flex.dishPerWeek * flex.dishKwh) / 7 : 0,
    flex.evHomeDaytime ? flex.evKwhPerWeek / 7 : 0,
  ].filter((e) => e > 0);
  const requested = perDay.reduce((a, b) => a + b, 0);
  if (requested === 0) return out;

  const evFrom = w.fromMin / 15;
  const evTo = w.toMin / 15;
  const lastStart = w.dayEndMin / 15 - BLOCK;
  for (let d = 0; d < DAYS; d++) {
    const base = d * SLOTS_PER_DAY;
    let eveningLoad = 0;
    for (let q = evFrom; q < evTo; q++) eveningLoad += out[base + q];
    const moved = Math.min(requested, eveningLoad);
    if (moved <= 0) continue;
    for (let q = evFrom; q < evTo; q++) out[base + q] -= (out[base + q] * moved) / eveningLoad;

    for (const e of perDay) {
      const share = (e * moved) / requested / BLOCK;
      let best = w.dayStartMin / 15;
      let bestCost = Infinity;
      for (let s = w.dayStartMin / 15; s <= lastStart; s++) {
        let cost = 0;
        for (let k = 0; k < BLOCK; k++) {
          const i = base + s + k;
          const fromSurplus = Math.min(share, Math.max(0, pv[i] - out[i]));
          cost += fromSurplus * unit.exp[i] + (share - fromSurplus) * unit.imp[i];
        }
        if (cost < bestCost - 1e-12) {
          bestCost = cost;
          best = s;
        }
      }
      for (let k = 0; k < BLOCK; k++) out[base + best + k] += share;
    }
  }
  return out;
}

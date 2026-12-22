// SPDX-License-Identifier: AGPL-3.0-or-later
import { SLOTS, SLOTS_PER_DAY, series, type Series } from './time';

export type Orientation = 'south' | 'eastWest' | 'east' | 'west';

/** The yearly figures from an energy bill (quick estimate). */
export interface QuickInput {
  importNormalKwh: number;
  importDalKwh: number;
  exportKwh: number;
  kWp: number;
  orientation: Orientation;
}

/**
 * Self-use assumed when the reported feed-in is more than the panels make. Low on purpose: oversized
 * systems really do use only 10-20% of their own power, and their figures must stand.
 */
const MIN_SELF_USE = 0.1;

export interface ProfileData {
  loadFractions: Series; // sums to 1
  solarPerKwp: Record<Orientation, Series>;
}

/** A year read from a smart-meter file. */
export interface Measured {
  resolution: 'quarter' | 'day';
  imp: Series; // kWh per slot, >= 0; for 'day' only the sum per grid day counts
  exp: Series;
  firstLocalDate: string; // 'YYYY-MM-DD', start of the 12 months
}

const total = (s: Series) => s.reduce((a, b) => a + b, 0);

/**
 * PV = kWp x the orientation's profile. Only when the reported feed-in is more than that makes (wrong kWp,
 * a typo) is it scaled up so that 10% of it is self-used, and `pvScaled` tells the UI to say so.
 */
function pvFor(q: QuickInput, exportKwh: number, data: ProfileData): { pv: Series; pvScaled: boolean } {
  const pv = data.solarPerKwp[q.orientation].map((x) => q.kWp * x);
  const pvYear = total(pv);
  if (exportKwh <= pvYear) return { pv, pvScaled: false };
  // no panels or no shape: spread the needed yield over the south profile
  const base = pvYear > 0 ? pv : data.solarPerKwp.south;
  const factor = exportKwh / (1 - MIN_SELF_USE) / total(base);
  return { pv: base.map((x) => x * factor), pvScaled: true };
}

/**
 * Household load and PV per quarter-hour from yearly figures.
 * Gross use = imports + PV - export, spread over the load profile.
 * ponytail: simulated imports/export won't match the bill exactly; upgrade: calibrate the load scale to the reported export
 */
export function buildProfiles(q: QuickInput, data: ProfileData): { load: Series; pv: Series; pvScaled: boolean } {
  const { pv, pvScaled } = pvFor(q, q.exportKwh, data);
  const gross = q.importNormalKwh + q.importDalKwh + total(pv) - q.exportKwh;
  return { load: data.loadFractions.map((f) => gross * f), pv, pvScaled };
}

/**
 * Household load and PV from a smart-meter file.
 * Quarters: PV = export + u and load = import + u, with u the solar power used directly. The net grid flow is
 * then exactly the meter's; u only spreads the rest of the panels' yearly yield over the hours with room for it.
 * Days: each day's gross use (import + PV - export) follows the standard profile of that day.
 * shortcut: import and export inside one quarter-hour are netted; split them if the totals drift from the meter by more than a few percent
 */
export function measuredProfiles(q: QuickInput, m: Measured, data: ProfileData): { load: Series; pv: Series; pvScaled: boolean } {
  const exported = total(m.exp);
  const { pv: model, pvScaled } = pvFor(q, exported, data);
  const load = series();
  const pv = series();
  if (m.resolution === 'quarter') {
    const room = model.map((x, i) => Math.max(0, x - m.exp[i]));
    const roomYear = total(room);
    const k = roomYear > 0 ? Math.max(0, total(model) - exported) / roomYear : 0;
    for (let i = 0; i < SLOTS; i++) {
      pv[i] = m.exp[i] + k * room[i];
      load[i] = m.imp[i] + k * room[i];
    }
    return { load, pv, pvScaled };
  }
  for (let from = 0; from < SLOTS; from += SLOTS_PER_DAY) {
    const day = (s: Series) => s.subarray(from, from + SLOTS_PER_DAY);
    const exp = total(day(m.exp));
    const made = total(day(model));
    const pvDay = exp > made ? exp / (1 - MIN_SELF_USE) : made;
    const gross = total(day(m.imp)) + pvDay - exp;
    const fractions = total(day(data.loadFractions));
    for (let i = from; i < from + SLOTS_PER_DAY; i++) {
      pv[i] = made > 0 ? (model[i] * pvDay) / made : 0;
      load[i] = (gross * data.loadFractions[i]) / fractions;
    }
  }
  return { load, pv, pvScaled };
}

// SPDX-License-Identifier: AGPL-3.0-or-later
import { SLOTS, series, type Series } from './time';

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

/**
 * Household load and PV per quarter-hour from yearly figures.
 * PV = kWp x the orientation's profile. Gross use = imports + PV - export, spread over the load profile.
 * Only when the reported feed-in is more than that PV makes (wrong kWp, a typo) is PV scaled up so that
 * 10% of it is self-used, and `pvScaled` tells the UI to say so.
 * ponytail: simulated imports/export won't match the bill exactly; upgrade: calibrate the load scale to the reported export
 */
export function buildProfiles(
  q: QuickInput,
  data: { loadFractions: Series; solarPerKwp: Record<Orientation, Series> },
): { load: Series; pv: Series; pvScaled: boolean } {
  const pv = series();
  const shape = data.solarPerKwp[q.orientation];
  for (let i = 0; i < SLOTS; i++) pv[i] = q.kWp * shape[i];
  let pvYear = pv.reduce((a, b) => a + b, 0);

  const pvScaled = q.exportKwh > pvYear;
  const needed = q.exportKwh / (1 - MIN_SELF_USE);
  if (pvScaled) {
    // no panels or no shape: spread the needed yield over the south profile
    const base = pvYear > 0 ? pv : Float64Array.from(data.solarPerKwp.south);
    const baseYear = base.reduce((a, b) => a + b, 0);
    for (let i = 0; i < SLOTS; i++) pv[i] = (base[i] * needed) / baseYear;
    pvYear = needed;
  }

  const gross = q.importNormalKwh + q.importDalKwh + pvYear - q.exportKwh;
  const load = series();
  for (let i = 0; i < SLOTS; i++) load[i] = gross * data.loadFractions[i];
  return { load, pv, pvScaled };
}

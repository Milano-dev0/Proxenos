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

/** At least this share of the PV yield is assumed to be used on site when the panels can't explain the feed-in. */
const MIN_SELF_USE = 0.3;

/**
 * Household load and PV per quarter-hour from yearly figures.
 * PV = kWp x the orientation's profile. Gross use = imports + PV - export, spread over the load profile.
 * When that PV is too small to explain the reported feed-in (wrong kWp, a typo), PV is scaled up so that
 * 30% of it is self-used, and `pvScaled` tells the UI to say so.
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

  const needed = q.exportKwh / (1 - MIN_SELF_USE);
  const pvScaled = pvYear < needed;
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

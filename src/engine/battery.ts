// SPDX-License-Identifier: AGPL-3.0-or-later
import { SLOTS, series, type Series } from './time';

/** kWh per slot, both >= 0. */
export interface Flows {
  imp: Series;
  exp: Series;
}

export interface BatterySpec {
  capacityKwh: number;
  powerKw: number;
  roundTrip: number; // 0-1
}

export function gridFlows(load: Series, pv: Series): Flows {
  const imp = series();
  const exp = series();
  for (let i = 0; i < SLOTS; i++) {
    const net = pv[i] - load[i];
    if (net > 0) exp[i] = net;
    else imp[i] = -net;
  }
  return { imp, exp };
}

/** Share of the PV yield used on site: (PV - export) / PV. */
export function selfConsumption(pv: Series, f: Flows): number {
  let p = 0;
  let e = 0;
  for (let i = 0; i < SLOTS; i++) {
    p += pv[i];
    e += f.exp[i];
  }
  return (p - e) / p;
}

/** Mode 1: charge from PV surplus, discharge into demand; never charges from the grid. Starts empty. */
export function battery(load: Series, pv: Series, b: BatterySpec): Flows {
  const imp = series();
  const exp = series();
  const eta = Math.sqrt(b.roundTrip); // half the round-trip loss on each side
  const maxSlot = b.powerKw / 4;
  let soc = 0;
  for (let i = 0; i < SLOTS; i++) {
    const net = pv[i] - load[i];
    if (net > 0) {
      const charge = Math.min(net, maxSlot, (b.capacityKwh - soc) / eta);
      soc += charge * eta;
      exp[i] = net - charge;
    } else {
      const out = Math.min(-net, maxSlot, soc * eta);
      soc -= out / eta;
      imp[i] = -net - out;
    }
  }
  return { imp, exp };
}

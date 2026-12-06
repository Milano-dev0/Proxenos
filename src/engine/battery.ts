// SPDX-License-Identifier: AGPL-3.0-or-later
import { DAYS, SLOTS, SLOTS_PER_DAY, series, type Series } from './time';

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

/**
 * Mode 1 (no `price`): charge from PV surplus, discharge into demand; never charges from the grid.
 * Mode 2 (`price` given): also charge from the grid in each day's k cheapest slots and discharge
 * (exporting the rest) in its k dearest, using only that day's prices. Starts empty.
 * ponytail: greedy daily cheapest/dearest-k heuristic; upgrade: LP schedule (highs-js) behind "geavanceerd"
 */
export function battery(load: Series, pv: Series, b: BatterySpec, price?: Series): Flows {
  const imp = series();
  const exp = series();
  const eta = Math.sqrt(b.roundTrip); // half the round-trip loss on each side
  const maxSlot = b.powerKw / 4;
  const action = price ? tradePlan(price, Math.ceil(b.capacityKwh / maxSlot), b.roundTrip) : null;
  let soc = 0;
  for (let i = 0; i < SLOTS; i++) {
    const net = pv[i] - load[i];
    if (action?.[i] === 1) {
      // charge: surplus first, then grid, up to the power and capacity limits
      const charge = Math.min(maxSlot, (b.capacityKwh - soc) / eta);
      const fromPv = Math.max(0, Math.min(net, charge));
      soc += charge * eta;
      exp[i] = Math.max(0, net) - fromPv;
      imp[i] = Math.max(0, -net) + charge - fromPv;
    } else if (action?.[i] === 2) {
      // discharge at full power: into the load first, the rest is exported
      const out = Math.min(maxSlot, soc * eta);
      soc -= out / eta;
      const toLoad = Math.min(Math.max(0, -net), out);
      imp[i] = Math.max(0, -net) - toLoad;
      exp[i] = Math.max(0, net) + out - toLoad;
    } else if (net > 0) {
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

/** Per slot: 1 = charge from grid, 2 = discharge, 0 = mode 1. Only on days where the spread covers the losses. */
function tradePlan(price: Series, k: number, roundTrip: number): Uint8Array {
  const plan = new Uint8Array(SLOTS);
  for (let d = 0; d < DAYS; d++) {
    const start = d * SLOTS_PER_DAY;
    const order = Array.from({ length: SLOTS_PER_DAY }, (_, q) => start + q).sort((a, b) => price[a] - price[b]);
    const cheap = order.slice(0, k);
    const dear = order.slice(-k);
    const mean = (xs: number[]) => xs.reduce((s, i) => s + price[i], 0) / xs.length;
    if (mean(dear) * roundTrip <= mean(cheap)) continue;
    for (const i of cheap) plan[i] = 1;
    for (const i of dear) plan[i] = 2;
  }
  return plan;
}

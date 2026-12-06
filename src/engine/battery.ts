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
 * Mode 1 (no `unit`): charge from PV surplus, discharge into demand; never charges from the grid.
 * Mode 2 (`unit` = per-slot import cost and export pay): on days where the k dearest import slots beat
 * the k cheapest by more than the losses, charge from the grid in the cheap slots, but only what the
 * dear slots need beyond the PV surplus earlier that day, and discharge in the dear slots. Stored energy
 * is exported only where export pay x efficiency beats the charging cost. Uses only that day's prices.
 * Starts empty.
 * ponytail: greedy daily cheapest/dearest-k heuristic; upgrade: LP schedule (highs-js) behind "geavanceerd"
 */
export function battery(load: Series, pv: Series, b: BatterySpec, unit?: { imp: Series; exp: Series }): Flows {
  const imp = series();
  const exp = series();
  const eta = Math.sqrt(b.roundTrip); // half the round-trip loss on each side
  const maxSlot = b.powerKw / 4;
  const plan = unit ? tradePlan(load, pv, unit, Math.ceil(b.capacityKwh / maxSlot), b.roundTrip, maxSlot) : null;
  let soc = 0;
  let gridLeft = 0; // state of charge still to be bought from the grid today
  for (let i = 0; i < SLOTS; i++) {
    const net = pv[i] - load[i];
    if (plan && i % SLOTS_PER_DAY === 0) gridLeft = plan.gridSoc[i / SLOTS_PER_DAY];
    const action = plan?.action[i] ?? 0;
    if (action === 1 && gridLeft > 0) {
      // charge: surplus first, then grid, within the power and capacity limits and today's grid target
      const fromPv = Math.max(0, Math.min(net, maxSlot, (b.capacityKwh - soc) / eta));
      const fromGrid = Math.max(0, Math.min(maxSlot - fromPv, (b.capacityKwh - soc) / eta - fromPv, gridLeft / eta));
      soc += (fromPv + fromGrid) * eta;
      gridLeft -= fromGrid * eta;
      exp[i] = Math.max(0, net) - fromPv;
      imp[i] = Math.max(0, -net) + fromGrid;
    } else if (action >= 2) {
      // discharge at full power: into the load first, the rest exported only where it pays (action 3)
      const need = Math.max(0, -net);
      const out = Math.min(maxSlot, soc * eta, action === 3 ? Infinity : need);
      soc -= out / eta;
      const toLoad = Math.min(need, out);
      imp[i] = need - toLoad;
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

/**
 * Per slot: 1 = may charge from grid, 2 = discharge into load, 3 = discharge and export, 0 = mode 1.
 * Per day: the state of charge to buy from the grid (what the dear slots need minus earlier PV surplus).
 */
function tradePlan(
  load: Series,
  pv: Series,
  unit: { imp: Series; exp: Series },
  k: number,
  roundTrip: number,
  maxSlot: number,
): { action: Uint8Array; gridSoc: Float64Array } {
  const action = new Uint8Array(SLOTS);
  const gridSoc = new Float64Array(DAYS);
  const eta = Math.sqrt(roundTrip);
  const order = new Array<number>(SLOTS_PER_DAY);
  for (let d = 0; d < DAYS; d++) {
    const start = d * SLOTS_PER_DAY;
    for (let q = 0; q < SLOTS_PER_DAY; q++) order[q] = start + q;
    order.sort((a, b) => unit.imp[a] - unit.imp[b]);
    let cheapMean = 0;
    let dearMean = 0;
    for (let j = 0; j < k; j++) {
      cheapMean += unit.imp[order[j]] / k;
      dearMean += unit.imp[order[SLOTS_PER_DAY - 1 - j]] / k;
    }
    if (dearMean * roundTrip <= cheapMean) continue;
    let deliver = 0;
    let firstDear = SLOTS_PER_DAY;
    for (let j = 0; j < k; j++) {
      const i = order[SLOTS_PER_DAY - 1 - j];
      const exports = unit.exp[i] * roundTrip > cheapMean;
      action[i] = exports ? 3 : 2;
      deliver += exports ? maxSlot : Math.min(maxSlot, Math.max(0, load[i] - pv[i]));
      firstDear = Math.min(firstDear, i - start);
    }
    let surplus = 0;
    for (let q = 0; q < firstDear; q++) surplus += Math.max(0, pv[start + q] - load[start + q]);
    gridSoc[d] = Math.max(0, deliver / eta - surplus * eta);
    for (let j = 0; j < k; j++) if (action[order[j]] === 0) action[order[j]] = 1;
  }
  return { action, gridSoc };
}

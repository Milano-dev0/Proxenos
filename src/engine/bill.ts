// SPDX-License-Identifier: AGPL-3.0-or-later
import type { Flows } from './battery';
import { DAYS, SLOTS, SLOTS_PER_DAY, series, type Series } from './time';

export interface TaxAssumptions {
  energyTaxPerKwh: number; // excl. VAT
  vat: number; // 0.21
  taxRefundPerYear: number;
  minFeedInShare: number; // 0.5 of the bare supply tariff
}

/** Per-kWh amounts as printed on the bill: incl. energy tax and VAT. */
export interface FixedContract {
  kind: 'fixed';
  normalPerKwh: number;
  dalPerKwh: number; // = normalPerKwh for "één tarief"
  feedInPerKwh: number;
  feedInCostPerKwh: number;
  fixedPerYear: number;
}

export interface DynamicContract {
  kind: 'dynamic';
  markupPerKwh: number; // excl. VAT
  feedInFeePerKwh: number;
  fixedPerYear: number;
}

export type Contract = FixedContract | DynamicContract;

export interface DalWindow {
  startMin: number;
  endMin: number;
  weekends: boolean;
  holidays: number[]; // grid day indices
}

/** 1 where the off-peak (dal) rate applies. A window may cross midnight. */
export function dalMask(w: DalWindow, weekdays: Uint8Array): Uint8Array {
  const mask = new Uint8Array(SLOTS);
  const holidays = new Set(w.holidays);
  for (let d = 0; d < DAYS; d++) {
    const allDay = holidays.has(d) || (w.weekends && (weekdays[d] === 0 || weekdays[d] === 6));
    for (let q = 0; q < SLOTS_PER_DAY; q++) {
      const min = q * 15;
      const night = w.startMin > w.endMin ? min >= w.startMin || min < w.endMin : min >= w.startMin && min < w.endMin;
      if (allDay || night) mask[d * SLOTS_PER_DAY + q] = 1;
    }
  }
  return mask;
}

/** € per imported kWh and € earned per exported kWh, per slot. `spot` is €/kWh excl. VAT. */
export function unitPrices(c: Contract, t: TaxAssumptions, ctx: { dal: Uint8Array; spot: Series }): { imp: Series; exp: Series } {
  const imp = series();
  const exp = series();
  if (c.kind === 'fixed') {
    // ponytail: bare tariff derived from the normal rate; upgrade to a separate input if contracts show a different one
    const bare = c.normalPerKwh / (1 + t.vat) - t.energyTaxPerKwh;
    const exportValue = Math.max(c.feedInPerKwh, t.minFeedInShare * bare) - c.feedInCostPerKwh;
    for (let i = 0; i < SLOTS; i++) {
      imp[i] = ctx.dal[i] ? c.dalPerKwh : c.normalPerKwh;
      exp[i] = exportValue;
    }
  } else {
    for (let i = 0; i < SLOTS; i++) {
      imp[i] = (ctx.spot[i] + c.markupPerKwh + t.energyTaxPerKwh) * (1 + t.vat);
      exp[i] = ctx.spot[i] - c.feedInFeePerKwh;
    }
  }
  return { imp, exp };
}

/** Yearly cost in euros, net of the tax refund. Pass `u` when the unit prices are already known. */
export function bill(
  f: Flows,
  c: Contract,
  t: TaxAssumptions,
  ctx: { dal: Uint8Array; spot: Series },
  u = unitPrices(c, t, ctx),
): number {
  let total = c.fixedPerYear - t.taxRefundPerYear;
  for (let i = 0; i < SLOTS; i++) total += f.imp[i] * u.imp[i] - f.exp[i] * u.exp[i];
  return total;
}

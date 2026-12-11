// SPDX-License-Identifier: AGPL-3.0-or-later
import { battery, gridFlows, type BatterySpec, type Flows } from './battery';
import { bill, unitPrices, type Contract, type DynamicContract, type TaxAssumptions } from './bill';
import { shiftLoad, type Flex, type ShiftWindows } from './shift';
import { BATTERY } from '../config/tariffs-2027';
import type { Series } from './time';

export type CardId = 'niets' | 'verschuiven' | 'dynamisch' | 'batterij' | 'wachten';
export const CARD_ORDER: CardId[] = ['niets', 'verschuiven', 'dynamisch', 'batterij', 'wachten'];

export type BatterySize = 5 | 10;

export interface Household {
  load: Series;
  pv: Series;
  current: Contract;
  dynamicOffer: DynamicContract;
  flex: Flex;
  windows: ShiftWindows;
  dal: Uint8Array;
}

export interface RunParams {
  spot: Series; // €/kWh excl. VAT
  tax: TaxAssumptions;
  feedInCostPerKwh: number; // replaces the current fixed contract's feed-in cost
  roundTrip: number;
  batteryCostPerYear: Record<BatterySize, number>;
  batteryPrice: Record<BatterySize, number>;
  batteryPriceDrop: number; // 0-1
}

export interface Variant {
  label: string;
  bill: number;
  gross: number; // saving vs niets
  net: number; // gross minus battery cost per year
  sizeKwh?: BatterySize;
}

export interface RunResult {
  cards: Record<CardId, { best: Variant; excluded: boolean }>;
}

const SPECS: Record<BatterySize, Omit<BatterySpec, 'roundTrip'>> = {
  5: { capacityKwh: 5, powerKw: BATTERY.sizes[5].powerKw.value },
  10: { capacityKwh: 10, powerKw: BATTERY.sizes[10].powerKw.value },
};

/** Every option's yearly bill, before the battery is paid for: the slow part of a run. */
interface Year {
  niets: Variant;
  verschuiven: Variant;
  dynamisch: Variant;
  batteries: Variant[];
  isDynamic: boolean;
}

const best = (vs: Variant[]) => vs.reduce((a, b) => (b.net > a.net ? b : a));

/** What `simulateYear` reads. No battery prices: runs that differ only in those share one year. */
export type YearParams = Pick<RunParams, 'spot' | 'tax' | 'feedInCostPerKwh' | 'roundTrip'>;

export function simulateYear(h: Household, p: YearParams): Year {
  const current: Contract =
    h.current.kind === 'fixed' ? { ...h.current, feedInCostPerKwh: p.feedInCostPerKwh } : h.current;
  const isDynamic = (c: Contract) => c.kind === 'dynamic';
  const ctx = { dal: h.dal, spot: p.spot };
  const units = new Map<Contract, ReturnType<typeof unitPrices>>();
  const unit = (c: Contract) => units.get(c) ?? units.set(c, unitPrices(c, p.tax, ctx)).get(c)!;
  const cost = (f: Flows, c: Contract) => bill(f, c, p.tax, ctx, unit(c));
  const plain = gridFlows(h.load, h.pv);
  const shifts = new Map<Contract, Series>();
  const shifted = (c: Contract) => shifts.get(c) ?? shifts.set(c, shiftLoad(h.load, h.pv, h.flex, h.windows, unit(c))).get(c)!;

  const base = cost(plain, current);
  const variant = (label: string, f: Flows, c: Contract, sizeKwh?: BatterySize): Variant => {
    const b = cost(f, c);
    const gross = base - b;
    return { label, bill: b, gross, net: gross, sizeKwh };
  };

  const niets = variant('huidig contract', plain, current);
  const verschuiven = variant('huidig contract + verschuiven', gridFlows(shifted(current), h.pv), current);
  const dyn = h.dynamicOffer;
  const dynamisch = best([
    variant('dynamisch', plain, dyn),
    variant('dynamisch + verschuiven', gridFlows(shifted(dyn), h.pv), dyn),
  ]);

  const contracts: [string, Contract][] = isDynamic(current)
    ? [['huidig dynamisch contract', current]]
    : [['huidig contract', current], ['dynamisch', dyn]];
  const batteries: Variant[] = [];
  for (const size of [5, 10] as const) {
    const spec = { ...SPECS[size], roundTrip: p.roundTrip };
    for (const [name, c] of contracts) {
      for (const shift of [false, true]) {
        const load = shift ? shifted(c) : h.load;
        const f = battery(load, h.pv, spec, isDynamic(c) ? unit(c) : undefined);
        batteries.push(variant(`batterij ${size} kWh + ${name}${shift ? ' + verschuiven' : ''}`, f, c, size));
      }
    }
  }
  return { niets, verschuiven, dynamisch, batteries, isDynamic: isDynamic(current) };
}

/** Pay for the batteries and pick the best of each card. */
export function priceYear(y: Year, p: RunParams): RunResult {
  const { niets, verschuiven, dynamisch, isDynamic } = y;
  const batterij = best(y.batteries.map((v) => ({ ...v, net: v.gross - p.batteryCostPerYear[v.sizeKwh!] })));

  const others = [niets, verschuiven, ...(isDynamic ? [] : [dynamisch]), batterij];
  const top = best(others);
  // ponytail: a one-off price drop compared against first-year savings; upgrade: multi-year horizon
  const drop = top === batterij && batterij.sizeKwh ? p.batteryPriceDrop * p.batteryPrice[batterij.sizeKwh] : 0;
  const wachten: Variant = { label: 'een jaar wachten', bill: niets.bill, gross: 0, net: drop };

  return {
    cards: {
      niets: { best: niets, excluded: false },
      verschuiven: { best: verschuiven, excluded: false },
      dynamisch: { best: dynamisch, excluded: isDynamic },
      batterij: { best: batterij, excluded: false },
      wachten: { best: wachten, excluded: false },
    },
  };
}

export const runOnce = (h: Household, p: RunParams): RunResult => priceYear(simulateYear(h, p), p);

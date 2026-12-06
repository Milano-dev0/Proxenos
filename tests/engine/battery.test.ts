// SPDX-License-Identifier: AGPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import { battery, gridFlows, selfConsumption } from '../../src/engine/battery';
import { unitPrices } from '../../src/engine/bill';
import { SLOTS, series } from '../../src/engine/time';
import { daily, daySum, dynamicOffer, h1, sum } from './households';

const eta = Math.sqrt(0.9);
const b5 = { capacityKwh: 5, powerKw: 2.5, roundTrip: 0.9 };

describe('gridFlows', () => {
  it('H1: imports 8.0 and exports 3.2 kWh a day', () => {
    const { load, pv } = h1();
    const f = gridFlows(load, pv);
    expect(sum(f.imp)).toBeCloseTo(2920, 6);
    expect(sum(f.exp)).toBeCloseTo(1168, 6);
  });

  it('H1: self-consumption is (PV - export) / PV', () => {
    const { load, pv } = h1();
    // PV 4.8/day, export 3.2/day -> 1/3
    expect(selfConsumption(pv, gridFlows(load, pv))).toBeCloseTo(1 / 3, 9);
  });
});

describe('battery mode 1 (self-consumption)', () => {
  it('H1 + 5 kWh: stores the whole surplus and covers 2.88 kWh of evening load', () => {
    const { load, pv } = h1();
    const f = battery(load, pv, b5);
    expect(sum(f.exp)).toBeCloseTo(0, 9);
    expect(daySum(f.imp, 0)).toBeCloseTo(8 - 3.2 * eta * eta, 4); // 5.12
    expect(daySum(f.imp, 1)).toBeCloseTo(5.12, 4);
  });

  it('never imports to charge', () => {
    const load = series(1);
    const f = battery(load, series(0), b5);
    expect(f.imp).toEqual(load);
  });

  it('caps the stored energy at the capacity (mode 1)', () => {
    const { load, pv } = h1();
    const f = battery(load, pv, { ...b5, capacityKwh: 1 });
    expect(daySum(f.exp, 0)).toBeCloseTo(3.2 - 1 / eta, 6);
  });
});

describe('battery mode 2 (daily price heuristic)', () => {
  // H2: no load, no PV; cheap 02:00-03:45, dear 18:00-19:45. Import and export at the same price.
  const h2Price = daily((q) => (q >= 8 && q <= 15 ? 0.05 : q >= 72 && q <= 79 ? 0.4 : 0.2));
  const same = (p: Float64Array) => ({ imp: p, exp: p });

  it('H2: charges 5 kWh in the cheapest slots and exports 4.5 kWh in the dearest', () => {
    const f = battery(series(0), series(0), b5, same(h2Price));
    expect(daySum(f.imp, 0)).toBeCloseTo(5, 4);
    expect(daySum(f.exp, 0)).toBeCloseTo(4.5, 4);
    expect(sum(f.imp.subarray(8, 16))).toBeCloseTo(5, 4);
    expect(sum(f.exp.subarray(72, 80))).toBeCloseTo(4.5, 4);
  });

  it('does not trade on a flat day', () => {
    const f = battery(series(0), series(0), b5, same(series(0.2)));
    expect(sum(f.imp) + sum(f.exp)).toBe(0);
  });

  it('does not trade when the spread does not cover the losses', () => {
    const price = daily((q) => (q >= 8 && q <= 15 ? 0.19 : q >= 72 && q <= 79 ? 0.2 : 0.195));
    const f = battery(series(0), series(0), b5, same(price)); // 0.20 x 0.9 = 0.18 < 0.19
    expect(sum(f.imp)).toBe(0);
  });

  it('does not export stored grid energy when the export rate is below the charging cost', () => {
    // import has taxes on top: 0.25 cheap / 0.60 dear; export earns spot only: 0.05 / 0.20
    const imp = daily((q) => (q >= 8 && q <= 15 ? 0.25 : q >= 72 && q <= 79 ? 0.6 : 0.4));
    const exp = daily((q) => (q >= 8 && q <= 15 ? 0.05 : q >= 72 && q <= 79 ? 0.2 : 0.12));
    const f = battery(series(0), series(0), b5, { imp, exp }); // 0.20 x 0.9 = 0.18 < 0.25
    expect(sum(f.exp)).toBe(0);
  });

  it('behaves exactly like mode 1 when prices are flat', () => {
    const { load, pv } = h1();
    const m1 = battery(load, pv, b5);
    const m2 = battery(load, pv, b5, same(series(0.2)));
    expect(m2.imp).toEqual(m1.imp);
    expect(m2.exp).toEqual(m1.exp);
  });

  it('never costs more than mode 1 on a dynamic contract with a realistic price shape', () => {
    // review probe: H1, 10 kWh, spot 0.05 at night / 0.15 in the evening / 0.09 otherwise
    const { load, pv } = h1();
    const spot = daily((q) => (q < 24 ? 0.05 : q >= 72 && q < 88 ? 0.15 : 0.09));
    const tax = { energyTaxPerKwh: 0.1, vat: 0.21, taxRefundPerYear: 0, minFeedInShare: 0.5 };
    const unit = unitPrices(dynamicOffer, tax, { dal: new Uint8Array(SLOTS), spot });
    const b10 = { capacityKwh: 10, powerKw: 5, roundTrip: 0.9 };
    const cost = (f: { imp: Float64Array; exp: Float64Array }) =>
      f.imp.reduce((s, x, i) => s + x * unit.imp[i] - f.exp[i] * unit.exp[i], 0);
    expect(cost(battery(load, pv, b10, unit))).toBeLessThanOrEqual(cost(battery(load, pv, b10)) + 1e-9);
  });
});

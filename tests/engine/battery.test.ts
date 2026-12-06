// SPDX-License-Identifier: AGPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import { battery, gridFlows, selfConsumption } from '../../src/engine/battery';
import { series } from '../../src/engine/time';
import { daySum, h1, sum } from './households';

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

  it('caps the stored energy at the capacity', () => {
    const { load, pv } = h1();
    const f = battery(load, pv, { ...b5, capacityKwh: 1 });
    expect(daySum(f.exp, 0)).toBeCloseTo(3.2 - 1 / eta, 6);
  });
});

// SPDX-License-Identifier: AGPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import { gridFlows } from '../../src/engine/battery';
import { shiftLoad, type Flex, type ShiftWindows } from '../../src/engine/shift';
import { series } from '../../src/engine/time';
import { daily, h1, sum } from './households';

const w: ShiftWindows = { fromMin: 19 * 60, toMin: 22 * 60, dayStartMin: 7 * 60, dayEndMin: 19 * 60 };
const flex: Flex = {
  washesPerWeek: 7,
  washKwh: 1,
  dishwasherDaytime: true,
  dishPerWeek: 7,
  dishKwh: 1,
  evKwhPerWeek: 0,
  evHomeDaytime: false,
};
// One-rate fixed contract from bill.test: import 0.30, export value -0.026033
const oneRate = { imp: series(0.3), exp: series(-0.026033) };
const evening = (q: number) => q >= 76 && q < 88;
const heavyEvening = () => daily((q) => (evening(q) ? 1 : 0.1));
const added = (after: Float64Array, before: Float64Array, from: number, to: number) => {
  let s = 0;
  for (let i = from; i < to; i++) s += Math.max(0, after[i] - before[i]);
  return s;
};

describe('shiftLoad', () => {
  it('keeps the yearly total', () => {
    const load = heavyEvening();
    expect(sum(shiftLoad(load, h1().pv, flex, w, oneRate))).toBeCloseTo(sum(load), 9);
  });

  it('puts the moved blocks in the PV window (day 0)', () => {
    const load = heavyEvening();
    const out = shiftLoad(load, h1().pv, flex, w, oneRate);
    expect(added(out, load, 40, 56)).toBeCloseTo(2, 9);
    expect(added(out, load, 0, 96)).toBeCloseTo(2, 9);
  });

  it('moves at most the evening load', () => {
    const { load, pv } = h1(); // evening 12 x 0.1 = 1.2 kWh < 2 requested
    const out = shiftLoad(load, pv, flex, w, oneRate);
    expect(added(out, load, 0, 96)).toBeCloseTo(1.2, 9);
    expect(sum(out.subarray(76, 88))).toBeCloseTo(0, 9);
  });

  it('without PV, follows the cheapest daytime import hour', () => {
    const load = heavyEvening();
    const imp = daily((q) => (q >= 60 && q < 64 ? 0.05 : 0.2)); // dip at 15:00
    const out = shiftLoad(load, series(0), { ...flex, dishwasherDaytime: false }, w, { imp, exp: series(0.1) });
    expect(added(out, load, 60, 64)).toBeCloseTo(1, 9);
  });

  it('on flat dynamic prices, still prefers PV surplus (exporting earns less than importing costs)', () => {
    // dynamic at spot 0.20: import (0.20 + 0.02 + 0.10) x 1.21 = 0.3872, export 0.19
    const load = heavyEvening();
    const out = shiftLoad(load, h1().pv, flex, w, { imp: series(0.3872), exp: series(0.19) });
    expect(added(out, load, 40, 56)).toBeCloseTo(2, 9);
  });

  it('leaves the load in the evening when moving it would cost more', () => {
    const load = heavyEvening();
    const imp = daily((q) => (q >= 76 ? 0.1 : 0.3)); // dal from 19:00, no PV
    const out = shiftLoad(load, series(0), flex, w, { imp, exp: series(0.05) });
    expect(out).toEqual(load);
  });

  it('H1: 1.2 kWh a day moves into surplus, so 438 kWh less import and export a year', () => {
    const { load, pv } = h1();
    const before = gridFlows(load, pv);
    const after = gridFlows(shiftLoad(load, pv, flex, w, oneRate), pv);
    expect(sum(before.imp) - sum(after.imp)).toBeCloseTo(438, 6);
    expect(sum(before.exp) - sum(after.exp)).toBeCloseTo(438, 6);
  });
});

// SPDX-License-Identifier: AGPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import { gridFlows } from '../../src/engine/battery';
import { bill, dalMask, unitPrices, type DynamicContract, type FixedContract, type TaxAssumptions } from '../../src/engine/bill';
import { SLOTS, series, slotIndex, weekdaysOf } from '../../src/engine/time';
import { daily, h1 } from './households';

const tax: TaxAssumptions = { energyTaxPerKwh: 0.1, vat: 0.21, taxRefundPerYear: 0, minFeedInShare: 0.5 };
const fixed: FixedContract = {
  kind: 'fixed',
  normalPerKwh: 0.3,
  dalPerKwh: 0.3,
  feedInPerKwh: 0.05,
  feedInCostPerKwh: 0.1,
  fixedPerYear: 0,
};
const dynamic: DynamicContract = { kind: 'dynamic', markupPerKwh: 0.02, feedInFeePerKwh: 0.01, fixedPerYear: 0 };
const noDal = new Uint8Array(SLOTS);
const h1Flows = () => {
  const { load, pv } = h1();
  return gridFlows(load, pv);
};

describe('dalMask', () => {
  const mask = dalMask(
    { startMin: 23 * 60, endMin: 7 * 60, weekends: true, holidays: [0] },
    weekdaysOf('2025-01-01'),
  );
  it('marks nights, weekends and holidays', () => {
    expect(mask[slotIndex(1, 1, 12 * 60)]).toBe(1); // holiday
    expect(mask[slotIndex(1, 2, 12 * 60)]).toBe(0); // Thursday noon
    expect(mask[slotIndex(1, 4, 12 * 60)]).toBe(1); // Saturday
    expect(mask[slotIndex(1, 2, 23 * 60)]).toBe(1); // night
    expect(mask[slotIndex(1, 2, 6 * 60 + 45)]).toBe(1);
    expect(mask[slotIndex(1, 2, 7 * 60)]).toBe(0);
  });
});

describe('bill: fixed contract', () => {
  it('H1, one rate: export at max(compensation, 50% of bare tariff) minus feed-in costs', () => {
    // bare = 0.30/1.21 - 0.10 = 0.147934; 0.5 x bare = 0.073967 > 0.05
    // export per kWh = 0.073967 - 0.10 = -0.026033
    // 2920 x 0.30 + 1168 x 0.026033 = 906.41
    expect(bill(h1Flows(), fixed, tax, { dal: noDal, spot: series(0) })).toBeCloseTo(906.41, 2);
  });

  it('H1, dal 0.20 from 23:00 to 07:00: 1168 night kWh at the dal rate', () => {
    const dal = dalMask({ startMin: 23 * 60, endMin: 7 * 60, weekends: false, holidays: [] }, weekdaysOf('2025-01-01'));
    // (2920 - 1168) x 0.30 + 1168 x 0.20 + 30.41 = 789.61
    expect(bill(h1Flows(), { ...fixed, dalPerKwh: 0.2 }, tax, { dal, spot: series(0) })).toBeCloseTo(789.61, 2);
  });

  it('adds the fixed costs and subtracts the tax refund', () => {
    const b = bill(h1Flows(), { ...fixed, fixedPerYear: 100 }, { ...tax, taxRefundPerYear: 600 }, { dal: noDal, spot: series(0) });
    expect(b).toBeCloseTo(906.41 + 100 - 600, 2);
  });
});

describe('unitPrices', () => {
  it('fixed: normal or dal per slot in, max(compensation, 50% bare) - feed-in cost out', () => {
    const dal = dalMask({ startMin: 23 * 60, endMin: 7 * 60, weekends: false, holidays: [] }, weekdaysOf('2025-01-01'));
    const u = unitPrices({ ...fixed, dalPerKwh: 0.2 }, tax, { dal, spot: series(0) });
    expect(u.imp[0]).toBe(0.2);
    expect(u.imp[slotIndex(1, 1, 12 * 60)]).toBe(0.3);
    expect(u.exp[0]).toBeCloseTo(-0.026033, 6);
  });

  it('dynamic: (spot + markup + tax) x (1 + VAT) in, spot - fee out', () => {
    const u = unitPrices(dynamic, tax, { dal: noDal, spot: series(0.2) });
    expect(u.imp[0]).toBeCloseTo(0.3872, 9);
    expect(u.exp[0]).toBeCloseTo(0.19, 9);
  });
});

describe('bill: dynamic contract', () => {
  it('H1, flat spot 0.10: (spot + markup + tax) x 1.21 in, spot - fee out', () => {
    // 2920 x 0.2662 - 1168 x 0.09 = 777.30 - 105.12 = 672.18
    expect(bill(h1Flows(), dynamic, tax, { dal: noDal, spot: series(0.1) })).toBeCloseTo(672.18, 2);
  });

  it('H1, negative spot while exporting: exporting costs money', () => {
    const spot = daily((q) => (q >= 40 && q <= 55 ? -0.05 : 0.1));
    // export revenue = (-0.05 - 0.01) x 1168 = -70.08 -> bill 672.18 + 175.20
    expect(bill(h1Flows(), dynamic, tax, { dal: noDal, spot })).toBeCloseTo(847.38, 2);
  });
});

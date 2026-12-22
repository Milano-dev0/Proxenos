// SPDX-License-Identifier: AGPL-3.0-or-later
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PLAUSIBILITY } from '../../src/config/tariffs-2027';
import { battery, gridFlows, selfConsumption } from '../../src/engine/battery';
import { evaluate } from '../../src/engine/index';
import { buildProfiles, measuredProfiles, type Measured, type Orientation, type QuickInput } from '../../src/engine/profile';
import { SLOTS, series, type Series } from '../../src/engine/time';
import { assumptions, daily, daySum, h1Household, sum } from './households';

const flatLoad = series(1 / SLOTS);
const sunny = daily((q) => (q >= 40 && q < 72 ? 1 / (32 * 365) : 0)); // 1 kWh per kWp per year, 10:00-18:00
const solarPerKwp = { south: sunny, eastWest: sunny, east: sunny, west: sunny } as Record<Orientation, Series>;
const synthetic = { loadFractions: flatLoad, solarPerKwp };
const quick = (over: Partial<QuickInput> = {}): QuickInput => ({
  importNormalKwh: 2000, importDalKwh: 1000, exportKwh: 0.5, kWp: 1, orientation: 'south', ...over,
});

describe('buildProfiles', () => {
  it('keeps the yearly totals: gross use = imports + PV - export', () => {
    const { load, pv, pvScaled } = buildProfiles(quick({ kWp: 4000, exportKwh: 2000 }), synthetic);
    expect(sum(pv)).toBeCloseTo(4000, 6);
    expect(sum(load)).toBeCloseTo(3000 + 4000 - 2000, 6);
    expect(pvScaled).toBe(false);
  });

  it('trusts a large system with low self-use (oversized systems use little of their own power)', () => {
    // 4,000 kWh PV, 3,600 kWh exported: 10% self-use is unusual but possible, so the figures stand
    const { load, pv, pvScaled } = buildProfiles(quick({ kWp: 4000, exportKwh: 3600 }), synthetic);
    expect(pvScaled).toBe(false);
    expect(sum(pv)).toBeCloseTo(4000, 6);
    expect(sum(load)).toBeCloseTo(3000 + 4000 - 3600, 6);
  });

  it('scales PV up only when the reported feed-in exceeds what the panels make', () => {
    const { load, pv, pvScaled } = buildProfiles(quick({ kWp: 1, exportKwh: 3000 }), synthetic);
    expect(pvScaled).toBe(true);
    expect(sum(pv)).toBeCloseTo(3000 / 0.9, 6); // assume at least 10% self-use
    expect(load.every((x) => x >= 0)).toBe(true);
  });

  it('gives PV the south shape when kWp is 0 but feed-in is reported', () => {
    const { pv, pvScaled } = buildProfiles(quick({ kWp: 0, exportKwh: 900 }), synthetic);
    expect(pvScaled).toBe(true);
    expect(sum(pv)).toBeCloseTo(1000, 6);
  });

  it('works without panels, and every card stays a number', () => {
    const { load, pv, pvScaled } = buildProfiles(quick({ kWp: 0, exportKwh: 0 }), synthetic);
    expect(sum(pv)).toBe(0);
    expect(pvScaled).toBe(false);
    expect(sum(load)).toBeCloseTo(3000, 6);
    const { cards } = evaluate({ ...h1Household(), load, pv }, assumptions());
    for (const c of cards) for (const v of [c.pess, c.expected, c.opt]) expect(Number.isFinite(v), c.id).toBe(true);
  });
});

// M1 in docs/engine-examples.md
describe('measuredProfiles', () => {
  const south = daily((q) => (q >= 40 && q < 60 ? 0.3 : 0)); // 6.0 kWh per kWp per day
  const m1Data = { loadFractions: flatLoad, solarPerKwp: { south, eastWest: south, east: south, west: south } as Record<Orientation, Series> };
  const m1: Measured = {
    resolution: 'quarter',
    imp: daily((q) => (q >= 72 && q < 88 ? 0.1 : 0)),
    exp: daily((q) => (q >= 40 && q < 56 ? 0.2 : q >= 60 && q < 64 ? 0.1 : 0)),
    firstLocalDate: '2025-12-01',
  };

  it('quarters: the grid flows equal the meter, and yearly PV equals the panels', () => {
    const { load, pv, pvScaled } = measuredProfiles(quick({ kWp: 1 }), m1, m1Data);
    const f = gridFlows(load, pv);
    for (const i of [40, 56, 60, 72, 96 * 200 + 41]) {
      expect(f.imp[i]).toBeCloseTo(m1.imp[i], 12);
      expect(f.exp[i]).toBeCloseTo(m1.exp[i], 12);
    }
    expect(pv[40]).toBeCloseTo(0.2 + 0.1 * (6 / 7), 9);
    expect(load[56]).toBeCloseTo(0.3 * (6 / 7), 9);
    expect(pv[60]).toBeCloseTo(0.1, 12); // sun the model does not expect: only what was exported
    expect(daySum(pv, 0)).toBeCloseTo(6, 9);
    expect(pvScaled).toBe(false);
  });

  it('quarters with 0 kWp but feed-in: 10% self-use on the south shape', () => {
    const { load, pv, pvScaled } = measuredProfiles(quick({ kWp: 0 }), m1, m1Data);
    expect(pvScaled).toBe(true);
    expect(daySum(pv, 0)).toBeCloseTo(4, 9); // 3.6 / 0.9
    expect(load[56]).toBeCloseTo(0.1, 9);
  });

  it('quarters without panels: the load is the import', () => {
    const { load, pv, pvScaled } = measuredProfiles(quick({ kWp: 0 }), { ...m1, exp: series() }, m1Data);
    expect(sum(pv)).toBe(0);
    expect(load).toEqual(m1.imp);
    expect(pvScaled).toBe(false);
  });

  it('days: gross use per day = import + PV - export, on the standard profile', () => {
    const exp = daily(() => 2 / 96);
    exp.fill(9 / 96, 0, 96); // day 0 exports more than the panels' 6
    const { load, pv, pvScaled } = measuredProfiles(quick({ kWp: 1 }), { ...m1, resolution: 'day', imp: daily(() => 5 / 96), exp }, m1Data);
    expect(daySum(load, 1)).toBeCloseTo(9, 9); // 5 + 6 - 2
    expect(load[96]).toBeCloseTo(9 / 96, 9);
    expect(daySum(pv, 1)).toBeCloseTo(6, 9);
    expect(daySum(pv, 0)).toBeCloseTo(10, 9); // 9 / 0.9
    expect(daySum(load, 0)).toBeCloseTo(6, 9); // 5 + 10 - 9
    expect(pvScaled).toBe(false);
  });
});

const profileFile = 'public/data/load-profile.json';
const solarFile = 'public/data/solar.json';
describe.skipIf(!existsSync(profileFile) || !existsSync(solarFile))('plausibility against Milieu Centraal (real data)', () => {
  const read = (f: string) => JSON.parse(readFileSync(f, 'utf8'));
  const data = () => {
    const lp = read(profileFile) as { fractionsE9: number[] };
    const so = read(solarFile) as { whPerKwp: Record<Orientation, number[]> };
    const toSeries = (xs: number[], div: number) => Float64Array.from(xs, (x) => x / div);
    return {
      loadFractions: toSeries(lp.fractionsE9, 1e9),
      solarPerKwp: Object.fromEntries(Object.entries(so.whPerKwp).map(([k, v]) => [k, toSeries(v, 1000)])) as Record<Orientation, Series>,
    };
  };

  // Self-use depends mostly on PV yield / use: 3 kWp on 3,500 kWh gives ~41%, 5 kWp on 3,000 kWh ~24%.
  // The reference is a typical new system (about 11 panels, 4.5 kWp south) on 3,500 kWh, yield / use ~1.3.
  it('reference household (3,500 kWh use, 4.5 kWp south): about 30% self-use, about 60% with 10 kWh storage', () => {
    const d = data();
    const kWp = 4.5;
    const pvYear = kWp * sum(d.solarPerKwp.south);
    // any split of imports and export with gross use 3,500 kWh gives the same profiles
    const { load, pv } = buildProfiles({ importNormalKwh: 3500 - 0.3 * pvYear, importDalKwh: 0, exportKwh: 0.7 * pvYear, kWp, orientation: 'south' }, d);
    expect(sum(load)).toBeCloseTo(3500, 3);
    const without = selfConsumption(pv, gridFlows(load, pv));
    const withBattery = selfConsumption(pv, battery(load, pv, { capacityKwh: 10, powerKw: 5, roundTrip: 0.9 }));
    expect(Math.abs(without - PLAUSIBILITY.selfUseNoStorage.value), `without ${without.toFixed(3)}`).toBeLessThanOrEqual(0.1);
    expect(Math.abs(withBattery - PLAUSIBILITY.selfUseWithStorage.value), `with ${withBattery.toFixed(3)}`).toBeLessThanOrEqual(0.12);
  });
});

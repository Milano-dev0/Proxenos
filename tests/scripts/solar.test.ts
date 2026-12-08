// SPDX-License-Identifier: AGPL-3.0-or-later
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parsePvgisTime, toLocalYear } from '../../scripts/lib/solar';
import { SLOTS, SLOTS_PER_DAY, slotIndex } from '../../src/engine/time';

const H = 3_600_000;

describe('PVGIS conversion', () => {
  it('reads a PVGIS stamp as the UTC hour it starts', () => {
    expect(parsePvgisTime('20230621:1211')).toBe(Date.UTC(2023, 5, 21, 12));
  });

  it('turns the UTC year into the local year (one night hour moves from the end to the start)', () => {
    const hours = Array.from({ length: 8760 }, (_, i) => ({ utcMs: Date.UTC(2023, 0, 1) + i * H, value: i % 24 === 12 ? 500 : 0 }));
    const out = toLocalYear(hours);
    expect(out).toHaveLength(8760);
    expect(out[0]).toEqual({ utcMs: Date.UTC(2022, 11, 31, 23), value: 0 });
    expect(out[8759].utcMs).toBe(Date.UTC(2023, 11, 31, 22));
    hours[8759].value = 1;
    expect(() => toLocalYear(hours)).toThrow(/night/);
  });
});

const file = 'public/data/solar.json';
describe.skipIf(!existsSync(file))('committed solar profiles', () => {
  const f = existsSync(file)
    ? (JSON.parse(readFileSync(file, 'utf8')) as { whPerKwp: Record<string, number[]> })
    : { whPerKwp: {} };

  it('has four orientations of 35,040 non-negative integers', () => {
    expect(Object.keys(f.whPerKwp).sort()).toEqual(['east', 'eastWest', 'south', 'west']);
    for (const v of Object.values(f.whPerKwp)) {
      expect(v).toHaveLength(SLOTS);
      expect(v.every((x) => Number.isInteger(x) && x >= 0)).toBe(true);
    }
  });

  it('peaks around solar noon in local time in summer (catches a clock error of an hour)', () => {
    const south = f.whPerKwp.south;
    let energy = 0;
    let weighted = 0;
    for (let d = slotIndex(6, 1, 0) / SLOTS_PER_DAY; d < slotIndex(8, 1, 0) / SLOTS_PER_DAY; d++) {
      for (let q = 0; q < SLOTS_PER_DAY; q++) {
        const e = south[d * SLOTS_PER_DAY + q];
        energy += e;
        weighted += e * (q * 15 + 7.5); // middle of the quarter, minutes
      }
    }
    const meanMin = weighted / energy;
    // solar noon in De Bilt is about 13:40 CEST; PVGIS centres each hourly value on HH:11 UTC
    expect(meanMin).toBeGreaterThan(13 * 60 + 25);
    expect(meanMin).toBeLessThan(13 * 60 + 55);
  });

  it('yields a plausible yearly amount for south', () => {
    const kwh = f.whPerKwp.south.reduce((a, b) => a + b, 0) / 1000;
    expect(kwh).toBeGreaterThan(850);
    expect(kwh).toBeLessThan(1100);
  });
});

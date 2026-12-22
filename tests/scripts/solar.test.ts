// SPDX-License-Identifier: AGPL-3.0-or-later
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkSolar, parsePvgisTime, toLocalYear } from '../../scripts/lib/solar';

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

describe('checkSolar', () => {
  const real = () => (JSON.parse(readFileSync('public/data/solar.json', 'utf8')) as { whPerKwp: Record<string, number[]> }).whPerKwp;

  it('accepts the committed profiles', () => expect(checkSolar(real())).toEqual([]));

  it.each<[string, (w: Record<string, number[]>) => Record<string, number[]>, RegExp]>([
    ['a missing orientation', ({ south, east, west }) => ({ south, east, west }), /eastWest/],
    ['a short profile', (w) => ({ ...w, east: w.east.slice(1) }), /east: .*35039/],
    ['a negative value', (w) => ({ ...w, west: w.west.map((v, i) => (i === 7 ? -1 : v)) }), /west: .*slot 7/],
    ['half the yield', (w) => ({ ...w, south: w.south.map((v) => Math.round(v / 2)) }), /south: .*kWh/],
    ['twice the yield', (w) => ({ ...w, eastWest: w.eastWest.map((v) => v * 2) }), /eastWest: .*kWh/],
    // solar noon in De Bilt is about 13:40 CEST
    ['a clock that is an hour off', (w) => ({ ...w, south: [...w.south.slice(4), 0, 0, 0, 0] }), /south: .*12:\d\d/],
  ])('names %s', (_, change, message) => {
    expect(checkSolar(change(real())).join('; ')).toMatch(message);
  });
});

// SPDX-License-Identifier: AGPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import { CBS_MONTHLY_KWH, checkProfile, dayShapes, homeColumns, toFractions } from '../../scripts/lib/load-profile';
import { SLOTS, slotIndex } from '../../src/engine/time';

const Q = 900_000;
const characteristics = [
  '\uFEFFID;Housing Type;PV;EV;Heating;AC;Cooking',
  'ID-1;Townhouse;No;No;Gas;No;Gas',
  'ID-2;Townhouse;Yes;No;Gas;No;Gas',
  'ID-3;Townhouse;No;Yes;Gas;No;Gas',
  'ID-4;Townhouse;No;No;All-electric;No;Electric',
  'ID-5;Apartment;No;No;Gas;Yes;Gas',
].join('\r\n');

/** The real layout: a row's label is the end of its quarter-hour, and the first row has no usage yet. */
function demand(cells: (start: Date) => (number | string)[], days = 8): string {
  const from = Date.UTC(2020, 6, 2); // a Thursday
  const lines = ['\uFEFFDate;Time;ID-1;ID-2;ID-3;ID-4;ID-5', '2-7-2020;00:00:00;77;77;77;77;77'];
  for (let k = 1; k <= days * 96; k++) {
    const end = new Date(from + k * Q);
    const label = `${end.getUTCDate()}-${end.getUTCMonth() + 1}-${end.getUTCFullYear()};${end.toISOString().slice(11, 19)}`;
    lines.push([label, ...cells(new Date(from + (k - 1) * Q))].join(';'));
  }
  return lines.join('\r\n');
}
const flat = (n: number) => Array<number>(96).fill(n);
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

describe('homes in the dataset', () => {
  it('uses homes without panels or EV on gas, matched by ID', () => {
    expect(homeColumns(characteristics, 'Date;Time;ID-1;ID-2;ID-3;ID-4;ID-5')).toEqual([2, 6]);
    expect(homeColumns(characteristics, '\uFEFFDate;Time;ID-5;ID-4;ID-3;ID-2;ID-1\r\n')).toEqual([6, 2]); // another column order
  });
  it('stops when no home matches or a home has no column', () => {
    expect(() => homeColumns(characteristics.replaceAll('Gas', 'gas boiler'), 'Date;Time;ID-1')).toThrow(/no homes/);
    expect(() => homeColumns(characteristics, 'Date;Time;ID-1')).toThrow(/ID-5/);
  });
});

describe('average day', () => {
  it('puts a row labelled 00:15 in the first quarter and 00:00 in the last one of the day before', () => {
    const [weekday] = dayShapes(demand((t) => {
      const v = t.getUTCHours() === 0 && t.getUTCMinutes() === 0 ? 5 : t.getUTCHours() === 23 && t.getUTCMinutes() === 45 ? 9 : 1;
      return [v, 99, 99, 99, v];
    }), [2, 6]);
    expect([weekday[0], weekday[1], weekday[94], weekday[95]]).toEqual([5, 1, 1, 9]); // and not the 77 of the first row
  });
  it('averages weekdays, Saturdays and Sundays apart, over the chosen homes only', () => {
    const shapes = dayShapes(demand((t) => {
      const v = t.getUTCDay() === 0 ? 30 : t.getUTCDay() === 6 ? 20 : 10;
      return [v, 99, 99, 99, v + 2];
    }), [2, 6]);
    expect(shapes).toEqual([flat(11), flat(21), flat(31)]);
  });
  it.each(['', 'x', '-1'])('stops at a missing or impossible value (%j)', (bad) => {
    expect(() => dayShapes(demand((t) => [t.getUTCDate() === 4 ? bad : 1, 1, 1, 1, 1]), [2, 6])).toThrow(/4-7-2020/);
  });
  it('stops when a kind of day is missing', () => {
    expect(() => dayShapes(demand(() => [1, 1, 1, 1, 1], 2), [2, 6])).toThrow(/no data/);
  });
});

describe('the profile for a year', () => {
  const f = toFractions([flat(1), flat(2), flat(3)], CBS_MONTHLY_KWH);

  it('has 35,040 integers summing to exactly 1e9 and passes its own check', () => {
    expect(f).toHaveLength(SLOTS);
    expect(f.every(Number.isInteger)).toBe(true);
    expect(sum(f)).toBe(1e9);
    expect(checkProfile(f, CBS_MONTHLY_KWH)).toEqual([]);
  });
  it('gives each month its share of the yearly use', () => {
    const january = sum(f.slice(0, slotIndex(2, 1, 0)));
    expect(january / 1e9).toBeCloseTo(220 / 2320, 5); // CBS: 220 of 2,320 kWh
  });
  it('puts Saturday and Sunday on the 2027 dates', () => {
    const [friday, saturday, sunday] = [1, 2, 3].map((d) => f[slotIndex(1, d, 720)]);
    expect(saturday / friday).toBeCloseTo(2, 3);
    expect(sunday / friday).toBeCloseTo(3, 3);
  });
  it.each<[string, (g: number[]) => number[], RegExp]>([
    ['a short file', (g) => g.slice(1), /35039/],
    ['a negative value', (g) => g.map((v, i) => (i === 5 ? -1 : v)), /slot 5/],
    ['a sum other than 1e9', (g) => g.map((v, i) => (i === 5 ? v + 1 : v)), /sum/],
    ['a month that is off', (g) => toFractions([flat(1), flat(2), flat(3)], [...CBS_MONTHLY_KWH.slice(0, 11), 300]) ?? g, /month 12/],
  ])('checkProfile names %s', (_, change, message) => {
    expect(checkProfile(change(f), CBS_MONTHLY_KWH).join('; ')).toMatch(message);
  });
});

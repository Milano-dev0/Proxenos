// SPDX-License-Identifier: AGPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import { amsterdamOffsetMin, SLOTS, slotIndex, toLocalGrid, weekdaysOf } from '../../src/engine/time';

const H = 3_600_000;
const Q = 900_000;

/** Points every `stepMs` from `fromMs` (inclusive) to `toMs` (exclusive). */
function points(fromMs: number, toMs: number, stepMs: number, value: (ms: number) => number) {
  const out: { utcMs: number; value: number }[] = [];
  for (let t = fromMs; t < toMs; t += stepMs) out.push({ utcMs: t, value: value(t) });
  return out;
}
// Local calendar year 2025 = 2024-12-31T23:00Z .. 2025-12-31T23:00Z
const y2025 = (v: (ms: number) => number, step = H) =>
  points(Date.UTC(2024, 11, 31, 23), Date.UTC(2025, 11, 31, 23), step, v);
const hoursSinceEpoch = (ms: number) => ms / H;

describe('slotIndex', () => {
  it('maps month/day/minute onto the 365-day grid', () => {
    expect(slotIndex(1, 1, 0)).toBe(0);
    expect(slotIndex(12, 31, 23 * 60 + 45)).toBe(SLOTS - 1);
    expect(slotIndex(3, 1, 0)).toBe(59 * 96);
  });
});

describe('toLocalGrid', () => {
  it('fills the missing spring-forward hour from the hour before (2025-03-30)', () => {
    const { values } = toLocalGrid(y2025(hoursSinceEpoch), 60, 'repeat');
    const localOne = Date.UTC(2025, 2, 30, 0) / H; // 01:00 CET
    expect(values[slotIndex(3, 30, 60)]).toBe(localOne);
    expect(values[slotIndex(3, 30, 120)]).toBe(localOne);
    expect(values[slotIndex(3, 30, 165)]).toBe(localOne);
    expect(values[slotIndex(3, 30, 180)]).toBe(Date.UTC(2025, 2, 30, 1) / H); // 03:00 CEST
  });

  it('keeps the first of the repeated fall-back hour (2025-10-26)', () => {
    const { values } = toLocalGrid(y2025(hoursSinceEpoch), 60, 'repeat');
    expect(values[slotIndex(10, 26, 120)]).toBe(Date.UTC(2025, 9, 26, 0) / H); // 02:00 CEST
    expect(values[slotIndex(10, 26, 180)]).toBe(Date.UTC(2025, 9, 26, 2) / H); // 03:00 CET
  });

  it('drops 29 February from a leap year', () => {
    const pts = points(Date.UTC(2023, 11, 31, 23), Date.UTC(2024, 11, 31, 23), H, hoursSinceEpoch);
    const { values } = toLocalGrid(pts, 60, 'repeat');
    expect(values[slotIndex(3, 1, 0)]).toBe(Date.UTC(2024, 1, 29, 23) / H);
    expect(values[slotIndex(2, 28, 23 * 60)]).toBe(Date.UTC(2024, 1, 28, 22) / H);
  });

  it('repeats an hourly price into its four quarters', () => {
    const { values } = toLocalGrid(y2025(() => 7), 60, 'repeat');
    expect(values.every((v) => v === 7)).toBe(true);
  });

  it('splits hourly energy over four quarters and keeps the 2025 total', () => {
    const { values } = toLocalGrid(y2025(() => 1), 60, 'split');
    expect(values[0]).toBe(0.25);
    // +1 h duplicated in spring, -1 h dropped in autumn: net 8760 for 2025
    expect(values.reduce((a, b) => a + b, 0)).toBeCloseTo(8760, 9);
  });

  it('takes quarter-hour input as is', () => {
    const { values } = toLocalGrid(y2025((ms) => ms / Q, Q), 15, 'split');
    expect(values[slotIndex(1, 1, 15)]).toBe(Date.UTC(2024, 11, 31, 23, 15) / Q);
  });

  it('reports the first local date of a rolling window', () => {
    const pts = points(Date.UTC(2025, 10, 30, 23), Date.UTC(2026, 10, 30, 23), H, () => 1);
    expect(toLocalGrid(pts, 60, 'repeat').firstLocalDate).toBe('2025-12-01');
  });

  it('throws when the input does not cover 12 months', () => {
    const half = points(Date.UTC(2024, 11, 31, 23), Date.UTC(2025, 5, 30, 22), H, () => 1);
    expect(() => toLocalGrid(half, 60, 'repeat')).toThrow(/12 months/);
  });

  it('throws on two years of input instead of keeping the first', () => {
    const two = points(Date.UTC(2023, 11, 31, 23), Date.UTC(2025, 11, 31, 23), H, () => 1);
    expect(() => toLocalGrid(two, 60, 'repeat')).toThrow(/12 months/);
  });

  it('throws when the step does not match stepMin', () => {
    expect(() => toLocalGrid(y2025(() => 1, Q), 60, 'split')).toThrow(/step/);
  });

  it('throws on a missing hour outside the DST switch', () => {
    const pts = y2025(() => 1).filter((_, i) => i !== 1000);
    expect(() => toLocalGrid(pts, 60, 'repeat')).toThrow(/step/);
  });

  it('throws on a value that is not a number', () => {
    const pts = y2025(() => 1);
    pts[500].value = NaN;
    expect(() => toLocalGrid(pts, 60, 'repeat')).toThrow(/value/);
  });
});

describe('weekdaysOf', () => {
  it('gives the weekday of each grid day within the window', () => {
    expect(weekdaysOf('2025-01-01')[0]).toBe(3); // Wednesday
    const w = weekdaysOf('2025-12-01');
    expect(w[0]).toBe(4); // 2026-01-01 is a Thursday
    expect(w[334]).toBe(1); // 2025-12-01 is a Monday
    expect(w.length).toBe(365);
  });
});

describe('amsterdamOffsetMin', () => {
  it('agrees with the time zone database for every hour of 2024-2027', () => {
    const hourOf = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Amsterdam', hour: '2-digit', hourCycle: 'h23' });
    const wrong: string[] = [];
    for (let t = Date.UTC(2024, 0, 1); t < Date.UTC(2028, 0, 1); t += 3_600_000) {
      if (new Date(t + amsterdamOffsetMin(t) * 60_000).getUTCHours() !== Number(hourOf.format(t))) wrong.push(new Date(t).toISOString());
    }
    expect(wrong).toEqual([]);
  });
});

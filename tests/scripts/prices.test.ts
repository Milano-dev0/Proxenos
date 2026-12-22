// SPDX-License-Identifier: AGPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import {
  checkPrices,
  fillGaps,
  localMidnightUtc,
  periodsFor,
  toPriceFile,
  toQuarters,
  resolutionOf,
  type PriceFile,
} from '../../scripts/lib/prices';
import { SLOTS, slotIndex } from '../../src/engine/time';

const Q = 900_000;
const meta = { from: '2023-12-01', to: '2024-12-01', fetchedOn: '2026-12-08' };

/** Quarter-hour points over one local year, value from the local date. */
function localYear(from: string, to: string, value: (d: Date) => number | null) {
  const out: { utcMs: number; value: number | null }[] = [];
  for (let t = localMidnightUtc(from); t < localMidnightUtc(to); t += Q) out.push({ utcMs: t, value: value(new Date(t)) });
  return out;
}
const dayFmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Amsterdam', day: 'numeric' });
const dayOfMonth = (t: Date) => Number(dayFmt.format(t));

describe('periodsFor', () => {
  it('gives three back-to-back 12-month periods ending with the last full month, newest first', () => {
    expect(periodsFor(new Date('2026-12-08'))).toEqual([
      { from: '2025-12-01', to: '2026-12-01' },
      { from: '2024-12-01', to: '2025-12-01' },
      { from: '2023-12-01', to: '2024-12-01' },
    ]);
  });
});

describe('toQuarters', () => {
  it('expands an hourly price to four equal quarters', () => {
    const q = toQuarters([0, 3600], [10, 20]);
    expect(q.map((p) => p.value)).toEqual([10, 10, 10, 10, 20, 20, 20, 20]);
    expect(q.slice(1).every((p, i) => p.utcMs - q[i].utcMs === Q)).toBe(true);
  });

  it('gives strict quarter-hour steps across the hourly to quarter-hourly switch', () => {
    const secs = [0, 3600, 7200, 8100, 9000, 9900];
    const q = toQuarters(secs, [1, 2, 3, 4, 5, 6]);
    expect(q.map((p) => p.value)).toEqual([1, 1, 1, 1, 2, 2, 2, 2, 3, 4, 5, 6]);
    expect(q.slice(1).every((p, i) => p.utcMs - q[i].utcMs === Q)).toBe(true);
  });
});

describe('omitted timestamps', () => {
  it('turns a missing hour into a gap instead of stretching the price before it', () => {
    const q = toQuarters([0, 7200, 10800], [10, 20, 30]);
    expect(q.map((p) => p.value)).toEqual([10, 10, 10, 10, null, null, null, null, 20, 20, 20, 20, 30, 30, 30, 30]);
  });

  it('turns a missing quarter-hour into a gap', () => {
    const q = toQuarters([0, 900, 2700, 3600], [1, 2, 3, 4]);
    expect(q.map((p) => p.value)).toEqual([1, 2, null, 3, 4]);
  });

  it('turns three missing quarter-hours into gaps, not an hourly price', () => {
    const q = toQuarters([0, 900, 1800, 5400, 6300], [1, 2, 3, 4, 5]);
    expect(q.map((p) => p.value)).toEqual([1, 2, 3, null, null, null, 4, 5]);
  });

  it('labels a period by its resolution, ignoring gaps', () => {
    expect(resolutionOf([0, 3600, 10800])).toBe('60min');
    expect(resolutionOf([0, 3600, 7200, 8100])).toBe('mixed');
    expect(resolutionOf([0, 900, 1800, 5400])).toBe('15min');
  });

  it('lists a day of omitted timestamps as filled', () => {
    const base = localMidnightUtc('2026-11-19') / 1000;
    const secs = [...Array(96).keys()].map((k) => base + k * 900).concat([...Array(96).keys()].map((k) => base + 2 * 86400 + k * 900));
    const { filledDays } = fillGaps(toQuarters(secs, secs.map(() => 50)));
    expect(filledDays).toEqual(['2026-11-20']);
  });
});

describe('fillGaps', () => {
  const base = localMidnightUtc('2026-11-19');
  const day = (d: number, v: number | null) =>
    Array.from({ length: 96 }, (_, q) => ({ utcMs: base + (d * 96 + q) * Q, value: v === null ? null : v + q }));

  it('fills a missing day with the day before and names it', () => {
    const { points, filledDays } = fillGaps([...day(0, 1), ...day(1, 100), ...day(2, null)]);
    expect(points.slice(192).map((p) => p.value)).toEqual(points.slice(96, 192).map((p) => p.value));
    expect(filledDays).toEqual(['2026-11-21']);
  });

  it('throws when the first day has a gap', () => {
    expect(() => fillGaps([{ utcMs: 0, value: null }, ...day(1, 1)])).toThrow(/first day/);
  });
});

describe('toPriceFile', () => {
  it('drops 29 February and keeps 1 March on 1 March', () => {
    const f = toPriceFile(localYear('2023-12-01', '2024-12-01', dayOfMonth) as { utcMs: number; value: number }[], meta);
    expect(f.centsPerMwh).toHaveLength(SLOTS);
    expect(f.centsPerMwh[slotIndex(3, 1, 0)]).toBe(100);
    expect(f.centsPerMwh[slotIndex(2, 28, 95 * 15)]).toBe(2800); // the grid day before 1 March is still 28 Feb
    expect(f.source).toBe('energy-charts.info');
  }, 20_000); // a full leap year through Intl date formatting: ~3 s alone, over 5 s when files run in parallel
});

describe('checkPrices', () => {
  const clean = (): PriceFile => ({
    source: 'energy-charts.info', license: 'CC BY 4.0', credit: 'x', fetchedOn: '2026-12-08',
    from: '2025-12-01', to: '2026-12-01', resolution: '15min', filledDays: [], centsPerMwh: Array(SLOTS).fill(8000),
  });

  it('accepts a clean file', () => expect(checkPrices(clean())).toEqual([]));
  it('rejects a short file', () => expect(checkPrices({ ...clean(), centsPerMwh: Array(SLOTS - 1).fill(1) })).not.toEqual([]));
  it('rejects a non-integer', () => {
    const f = clean();
    f.centsPerMwh[5] = 1.5;
    expect(checkPrices(f)).not.toEqual([]);
  });
  it('accepts prices up to the day-ahead market limits (-500 and 4,000 EUR/MWh)', () => {
    const f = clean();
    f.centsPerMwh[5] = 400_000;
    f.centsPerMwh[6] = -50_000;
    expect(checkPrices(f)).toEqual([]);
  });

  it('rejects a price beyond the market limits', () => {
    const f = clean();
    f.centsPerMwh[5] = 400_001;
    expect(checkPrices(f)).not.toEqual([]);
    f.centsPerMwh[5] = -50_001;
    expect(checkPrices(f)).not.toEqual([]);
  });
  it('rejects a year whose average cannot be right', () => {
    expect(checkPrices({ ...clean(), centsPerMwh: Array(SLOTS).fill(0) }).join()).toMatch(/average/);
    expect(checkPrices({ ...clean(), centsPerMwh: Array(SLOTS).fill(80_000) }).join()).toMatch(/average/);
  });

  describe('against the file it replaces', () => {
    /** The price of a real date: the same date has the same price in every file, whatever its period. */
    const file = (from: string, to: string, shift = 0): PriceFile => {
      const [y, m] = from.split('-').map(Number);
      const centsPerMwh = Array.from({ length: SLOTS }, (_, i) => {
        const year = i >= slotIndex(m, 1, 0) ? y : y + 1;
        return 5000 + (((i + shift + SLOTS) % SLOTS) * 37 + year * 101) % 7919;
      });
      return { ...clean(), from, to, centsPerMwh };
    };
    const old = file('2025-12-01', '2026-12-01');

    it('accepts the next month, a repeat of the same month and a file from over a year later', () => {
      expect(checkPrices(file('2026-01-01', '2027-01-01'), old)).toEqual([]);
      expect(checkPrices(old, old)).toEqual([]);
      expect(checkPrices(file('2027-01-01', '2028-01-01', 4), old)).toEqual([]); // nothing in common to compare
    });
    it('accepts a few corrected days', () => {
      const f = file('2026-01-01', '2027-01-01');
      for (let i = 0; i < 3 * 96; i++) f.centsPerMwh[slotIndex(5, 10, 0) + i] += 200;
      expect(checkPrices(f, old)).toEqual([]);
    });
    it('accepts tiny corrections everywhere (up to 0.1 cent per kWh), not bigger ones', () => {
      const moved = (by: number) => ({ ...old, centsPerMwh: old.centsPerMwh.map((v) => v + by) });
      expect(checkPrices(moved(100), old)).toEqual([]);
      expect(checkPrices(moved(-101), old).join()).toMatch(/differ/);
    });
    it('rejects prices that moved by an hour, also when only one month overlaps', () => {
      expect(checkPrices(file('2026-01-01', '2027-01-01', 4), old).join()).toMatch(/differ.*delete the old file/);
      expect(checkPrices(file('2026-11-01', '2027-11-01', 4), old).join()).toMatch(/differ/);
    });
  });

  it('rejects more than 3 filled days', () => {
    expect(checkPrices({ ...clean(), filledDays: ['a', 'b', 'c', 'd'] })).not.toEqual([]);
  });
});

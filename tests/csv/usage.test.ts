// SPDX-License-Identifier: AGPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import { detect, readTable } from '../../src/csv/table';
import { toUsage, type Usage } from '../../src/csv/usage';
import { amsterdamOffsetMin, slotIndex, type Series } from '../../src/engine/time';
import { localTime, makeCsv, midnight, P1_HEADER, type MakeOptions } from './make';

const parse = (text: string) => {
  const t = readTable(text)!;
  return toUsage(t, detect(t).columns);
};
const usage = (text: string): Usage => {
  const r = parse(text);
  if (!r.ok) throw new Error(`refused: ${r.problem}`);
  return r.usage;
};
const problem = (text: string) => {
  const r = parse(text);
  return r.ok ? null : r.problem;
};
const year = { from: '2025-12-01', days: 365, stepMin: 15 } as const satisfies MakeOptions;
const yearCsv = makeCsv(year);
const max = (s: Series) => s.reduce((a, b) => Math.max(a, b), -Infinity);
const min = (s: Series) => s.reduce((a, b) => Math.min(a, b), Infinity);
const day = (s: Series, m: number, d: number) => s.subarray(slotIndex(m, d, 0), slotIndex(m, d, 0) + 96).reduce((a, b) => a + b, 0);
const largestDifference = (a: Series, b: Series) => a.reduce((acc, x, i) => Math.max(acc, Math.abs(x - b[i])), 0);
/** Keep the header and the lines `keep` accepts. */
const filter = (csv: string, keep: (line: string, i: number) => boolean) => csv.split('\n').filter((l, i) => i === 0 || keep(l, i)).join('\n');

/** Usage per interval (not readings) with a day pattern, so a wrong clock shows. */
function intervals(time: (utcMs: number) => string, header = 'time,Import kWh,Export kWh', stepMin = 15) {
  const lines = [header];
  for (let t = midnight('2025-12-01'); t < midnight('2026-12-01'); t += stepMin * 60_000) {
    const hour = Number(localTime(t).slice(11, 13));
    lines.push(`${time(t)},${hour >= 18 && hour < 22 ? 0.3 : 0.05},${hour >= 11 && hour < 15 ? 0.4 : 0}`);
  }
  return lines.join('\n');
}

describe('meter readings', () => {
  it('per 15 minutes: usage is the difference with the next reading', () => {
    const u = usage(yearCsv);
    expect(u.measured.resolution).toBe('quarter');
    expect(u.measured.firstLocalDate).toBe('2025-12-01');
    expect([u.from, u.to]).toEqual(['2025-12-01', '2026-11-30']);
    expect(u.measured.imp[slotIndex(6, 15, 600)]).toBeCloseTo(0.1, 2);
    expect(u.measured.exp[slotIndex(6, 15, 600)]).toBeCloseTo(0.05, 2);
    expect(u.measured.imp[slotIndex(11, 30, 1425)]).toBeCloseTo(0.1, 2); // the file ends at 23:45: filled from a week before
    expect(u.importKwh).toBeCloseTo(3504, 0);
    expect(u.exportKwh).toBeCloseTo(1752, 0);
    expect(u.gapDays).toBe(0);
  });

  it('per day: the reading is taken at the start of the day', () => {
    const u = usage(makeCsv({ ...year, stepMin: 1440, imp: (i) => (i === 100 ? 20 : 8) }));
    expect(u.measured.resolution).toBe('day');
    expect(day(u.measured.imp, 6, 15)).toBeCloseTo(8, 1);
    expect(day(u.measured.imp, 3, 11)).toBeCloseTo(20, 1); // 1 December + 100 days
    expect(day(u.measured.imp, 3, 12)).toBeCloseTo(8, 1);
  });

  it.each(['repeated', 'written once'])('the autumn hour %s', (how) => {
    let csv = yearCsv;
    if (how === 'written once') {
      const seen = new Set<string>();
      csv = filter(csv, (l) => !seen.has(l.slice(0, 16)) && !!seen.add(l.slice(0, 16)));
    }
    const { imp } = usage(csv).measured;
    for (let s = slotIndex(10, 25, 60); s < slotIndex(10, 25, 300); s++) expect(imp[s]).toBeCloseTo(0.1, 2);
    expect(max(imp)).toBeLessThan(0.2);
  });

  it('reads a daily file as the app writes it now: 00:00 in the time, wattage columns, empty rows before the first reading', () => {
    const rows = makeCsv({ from: '2025-11-01', days: 396, stepMin: 1440, imp: () => 8 }).trim().split('\n').slice(1);
    const csv = [
      `${P1_HEADER},L1 max W,L2 max W,L3 max W`,
      '2025-10-31 00:00,,,,,,,',
      ...rows.map((l) => `${l.replace(',', ' 00:00,')},2623,2091,-12`),
    ];
    const u = usage(csv.join('\n'));
    expect(u.measured.resolution).toBe('day');
    expect(u.gapDays).toBe(0);
    expect(Math.abs(u.importKwh - 365 * 8)).toBeLessThan(1);
  });

  it('uses the last 12 months of a longer file', () => {
    const u = usage(makeCsv({ from: '2024-12-01', days: 730, stepMin: 1440, imp: (i) => (i < 364 ? 20 : 8) }));
    expect(u.measured.firstLocalDate).toBe('2025-11-30');
    expect(Math.abs(u.importKwh - 365 * 8)).toBeLessThan(2);
  });

  it('works over 29 February', () => {
    const u = usage(makeCsv({ from: '2027-06-01', days: 366, stepMin: 60, imp: () => 0.4 }));
    expect(u.measured.firstLocalDate).toBe('2027-06-01');
    expect(u.measured.imp[slotIndex(2, 28, 720)]).toBeCloseTo(0.1, 2);
  });

  it('works when the export was made halfway through today', () => {
    const u = usage(filter(makeCsv({ ...year, days: 380 }), (l) => l < '2026-12-10 13:15'));
    expect(u.to).toBe('2026-12-10');
    expect(u.measured.imp[slotIndex(12, 10, 1200)]).toBeCloseTo(0.1, 2);
  });

  it('keeps the energy of days the meter was offline', () => {
    const u = usage(filter(yearCsv, (l) => l < '2026-05-10' || l >= '2026-05-13'));
    expect(u.gapDays).toBe(3);
    expect(u.importKwh).toBeCloseTo(3504, 0);
  });

  it('a replaced meter gives no negative usage and no spike', () => {
    const csv = yearCsv.split('\n').map((l) => {
      if (l < '2026-05-10' || !/^2/.test(l)) return l;
      const [time, a, b, c, d] = l.split(',');
      return [time, +a - 8352, (+b - 4651).toFixed(3), +c - 3095, (+d - 7453).toFixed(3)].join(',');
    });
    // the new meter starts far below the old one
    const { imp, exp } = usage(csv.join('\n')).measured;
    expect(min(imp)).toBeGreaterThanOrEqual(0);
    expect(max(imp)).toBeLessThan(0.2);
    expect(max(exp)).toBeLessThan(0.2);
  });

  it.each([1, 2])('%i readings of zero in between are faults, not a new meter', (n) => {
    const at = yearCsv.split('\n').findIndex((l) => l.startsWith('2026-05-10 12:00'));
    const csv = yearCsv.split('\n').map((l, i) => (i >= at && i < at + n ? `${l.slice(0, 16)},0,0,0,0` : l));
    const u = usage(csv.join('\n'));
    expect(u.importKwh).toBeCloseTo(3504, 0);
    expect(max(u.measured.imp)).toBeLessThan(0.2);
  });

  it('an export register that never moves means no feed-in', () => {
    expect(usage(makeCsv({ ...year, exp: () => 0 })).exportKwh).toBe(0);
  });

  it('ignores a column that is empty in every row, like a tariff the meter does not have', () => {
    const csv = yearCsv.split('\n').map((l, i) => {
      const [time, , b, , d] = l.split(',');
      return i && l ? `${time},,${b},,${d}` : l;
    });
    expect(usage(csv.join('\n')).importKwh).toBeCloseTo(3504, 0);
  });

  it('newest row first gives the same result', () => {
    const [header, ...rows] = yearCsv.trim().split('\n');
    const a = usage(yearCsv).measured;
    const b = usage([header, ...rows.reverse()].join('\n')).measured;
    expect(largestDifference(a.imp, b.imp)).toBeLessThan(0.002);
  });
});

describe('usage per interval', () => {
  const local = usage(intervals(localTime)).measured;

  it('per hour is split over the quarters', () => {
    const u = usage(intervals(localTime, undefined, 60));
    expect(u.measured.resolution).toBe('quarter');
    expect(u.measured.imp[slotIndex(6, 15, 19 * 60)]).toBeCloseTo(0.3 / 4, 9);
  });

  it('per 15 minutes is taken as it is', () => {
    expect(local.imp[slotIndex(7, 1, 18 * 60)]).toBeCloseTo(0.3, 9);
    expect(local.imp[slotIndex(7, 1, 18 * 60 - 15)]).toBeCloseTo(0.05, 9);
  });

  it.each<[string, string, (t: number) => string]>([
    ['with an offset', 'time,Import kWh,Export kWh', (t) => `${localTime(t).replace(' ', 'T')}:00+0${amsterdamOffsetMin(t) / 60}:00`],
    ['in UTC, by its header', 'time (UTC),Import kWh,Export kWh', (t) => new Date(t).toISOString().slice(0, 16).replace('T', ' ')],
    ['in winter time all year', 'time,Import kWh,Export kWh', (t) => new Date(t + 3_600_000).toISOString().slice(0, 16).replace('T', ' ')],
  ])('times %s end on the same grid', (_, header, time) => {
    const other = usage(intervals(time, header)).measured;
    expect(largestDifference(local.imp, other.imp)).toBeLessThan(1e-9);
    expect(largestDifference(local.exp, other.exp)).toBeLessThan(1e-9);
  });

  it('a file without a feed-in column means no feed-in', () => {
    const csv = intervals(localTime).split('\n').map((l) => l.split(',').slice(0, 2).join(',')).join('\n');
    expect(usage(csv).exportKwh).toBe(0);
  });

  it.each<[string, number]>([['hour', 60], ['quarter', 15]])('rows per %s that are labelled up to 24:00', (_, stepMin) => {
    const upTo24 = (t: number) => {
      const end = localTime(t + stepMin * 60_000);
      return end.endsWith('00:00') ? `${localTime(t).slice(0, 10)} 24:00` : end;
    };
    const u = usage(intervals(upTo24, undefined, stepMin));
    const startLabelled = usage(intervals(localTime, undefined, stepMin));
    expect([u.from, u.to, u.gapDays]).toEqual(['2025-12-01', '2026-11-30', 0]);
    expect(largestDifference(u.measured.imp, startLabelled.measured.imp)).toBeLessThan(1e-9); // same energy, same quarter
  });

  it('reads an empty feed-in cell as zero', () => {
    const u = usage(intervals(localTime, undefined, 60).replaceAll(/,0$/gm, ','));
    expect(u.exportKwh).toBeCloseTo(4 * 0.4 * 365, 0);
    expect(u.gapDays).toBe(0);
  });

  it('empty rows in the hour the clock skips do not move the summer', () => {
    const lines = intervals(localTime).split('\n');
    const at = lines.findIndex((l) => l.startsWith('2026-03-29 03:00'));
    lines.splice(at, 0, ...['00', '15', '30', '45'].map((m) => `2026-03-29 02:${m},,`));
    expect(largestDifference(local.exp, usage(lines.join('\n')).measured.exp)).toBeLessThan(1e-9);
  });

  it('converts Wh', () => {
    const csv = intervals(localTime, 'time,Import (Wh),Export (Wh)').split('\n').map((l, i) => {
      const [t, a, b] = l.split(',');
      return i ? `${t},${+a * 1000},${+b * 1000}` : l;
    });
    expect(largestDifference(local.imp, usage(csv.join('\n')).measured.imp)).toBeLessThan(1e-9);
  });
});

describe('refuses', () => {
  const columns = { time: 0, imp: [1], exp: [2] };

  it('less than a year', () => expect(problem(makeCsv({ ...year, days: 200 }))).toBe('too-short'));
  it('a year with 40 days missing', () =>
    expect(problem(filter(yearCsv, (l) => l < '2026-05-01' || l >= '2026-06-10'))).toBe('gaps'));
  it('accepts a year with 20 days missing', () =>
    expect(problem(filter(yearCsv, (l) => l < '2026-05-01' || l >= '2026-05-21'))).toBeNull());
  it('a year in which the same hour is missing every day, without hanging', () => {
    const csv = filter(intervals((t) => new Date(t).toISOString()), (l) => l.slice(11, 13) !== '03');
    expect(problem(csv)).toBe('gaps');
  });
  it('several rows for the same time', () => {
    const [header, ...rows] = intervals(localTime, undefined, 60).split('\n');
    expect(problem([header, ...rows.flatMap((r) => [r, r])].join('\n'))).toBe('double-times');
  });
  it('the same column twice', () => {
    const t = readTable(intervals(localTime, undefined, 60))!;
    expect(toUsage(t, { ...columns, imp: [1, 1] })).toEqual({ ok: false, problem: 'same-column' });
    expect(toUsage(t, { ...columns, exp: [1] })).toEqual({ ok: false, problem: 'same-column' });
  });
  it('one reading per month', () => {
    const rows = Array.from({ length: 13 }, (_, i) => `2025-${String((i % 12) + 1).padStart(2, '0')}-01,${100 + i * 200},${i}`.replace('2025', i > 11 ? '2026' : '2025'));
    expect(problem(['time,Import kWh,Export kWh', ...rows].join('\n'))).toBe('too-coarse');
  });
  it('no time column', () => {
    const t = readTable(intervals(localTime))!;
    expect(toUsage(t, { ...columns, time: -1 })).toEqual({ ok: false, problem: 'no-time' });
    expect(toUsage(t, { time: 1, imp: [2], exp: [] })).toEqual({ ok: false, problem: 'no-time' });
  });
  it('no import column, or one without numbers', () => {
    const t = readTable(intervals(localTime))!;
    expect(toUsage(t, { ...columns, imp: [] })).toEqual({ ok: false, problem: 'no-numbers' });
    expect(problem('time,import\n2026-01-01 00:00,veel\n2026-01-01 00:15,weinig')).toBe('no-numbers');
  });
  it('totals no household has: nothing, far too much, or negative usage', () => {
    expect(problem(makeCsv({ ...year, imp: () => 0 }))).toBe('implausible');
    expect(problem(makeCsv({ ...year, stepMin: 1440, imp: () => 0.008 }))).toBe('implausible'); // 3 kWh: 12.345 read as 12 kWh
    expect(problem(makeCsv({ ...year, imp: () => 4 }))).toBe('implausible'); // 140,160 kWh
    expect(problem(intervals(localTime).replaceAll(',0.05,', ',-0.05,'))).toBe('implausible');
  });
});

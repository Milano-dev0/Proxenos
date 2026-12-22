// SPDX-License-Identifier: AGPL-3.0-or-later
// Meter readings or usage per interval -> one year of import and export on the engine's local-clock grid.
import type { Measured } from '../engine';
import { SLOTS_PER_DAY, toLocalGrid } from '../engine/time';
import { decimalComma, parseStamp, toNumber, type Columns, type Stamp, type Table } from './table';

export type Problem =
  | 'empty'
  | 'excel'
  | 'too-big'
  | 'gas-water'
  | 'no-time'
  | 'no-numbers'
  | 'too-coarse'
  | 'too-short'
  | 'gaps'
  | 'implausible';

export interface Usage {
  measured: Measured;
  importKwh: number;
  exportKwh: number;
  from: string; // first and last day, 'YYYY-MM-DD'
  to: string;
  gapDays: number;
}

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const SLOT = 15 * MIN;
const MAX_GAP_DAYS = 30;
const MAX_KWH = 100_000; // the same limit as the yearly figures in the form

/** The Dutch clock's distance from UTC: the EU rule, much faster than Intl for a year of quarter-hours. */
export function amsterdamOffsetMin(utcMs: number): 60 | 120 {
  const y = new Date(utcMs).getUTCFullYear();
  const lastSunday = (month: number) => {
    const end = new Date(Date.UTC(y, month, 31)); // March and October have 31 days
    return Date.UTC(y, month, 31 - end.getUTCDay(), 1);
  };
  return utcMs >= lastSunday(2) && utcMs < lastSunday(9) ? 120 : 60;
}

/** A Dutch wall-clock time (written as if it were UTC) -> UTC; in the repeated autumn hour, the first one. */
const toUtc = (wall: number) => {
  const summer = wall - 2 * HOUR;
  return amsterdamOffsetMin(summer) === 120 ? summer : wall - HOUR;
};
const toWall = (utc: number) => utc + amsterdamOffsetMin(utc) * MIN;
const wallOf = (s: Stamp) => Date.UTC(s.y, s.m - 1, s.d) + s.min * MIN;
const dateOf = (wall: number) => new Date(wall).toISOString().slice(0, 10);

/** The hour the Dutch clock skips in spring. A file that has it isn't on the Dutch clock. */
const isSkipped = (s: Stamp) => s.min >= 120 && s.min < 180 && s.m === 3 && toWall(toUtc(wallOf(s))) !== wallOf(s);

interface Row {
  t: number; // UTC
  imp: number;
  exp: number;
}

function readRows(table: Table, c: Columns): { rows: Row[]; readings: boolean } | Problem {
  const lines: { stamp: Stamp; cells: string[] }[] = [];
  for (const cells of table.rows) {
    const stamp = parseStamp(cells[c.time] ?? '');
    if (stamp) lines.push({ stamp, cells });
  }
  if (lines.length < 2) return 'no-time';
  if (wallOf(lines[0].stamp) > wallOf(lines[lines.length - 1].stamp)) lines.reverse();

  // a column that is empty in every row is a tariff the meter doesn't have
  const used = (columns: number[]) => columns.filter((i) => lines.some((l) => l.cells[i]?.trim()));
  const imports = used(c.imp);
  if (!imports.length) return 'no-numbers';
  const chosen = [...imports, ...used(c.exp)];
  const comma = decimalComma(lines.flatMap((l) => chosen.map((i) => l.cells[i] ?? '')));
  const factor = chosen.map((i) => (/(^|[^a-z])wh\b/i.test(table.header[i]) ? 0.001 : 1));
  const utcHeader = /utc|gmt/i.test(table.header[c.time]);
  const winterTime = lines.some((l) => l.stamp.offsetMin === null && isSkipped(l.stamp));

  const rises = chosen.map(() => 0);
  const drops = chosen.map(() => 0);
  let last: number[] | null = null;
  const rows: Row[] = [];
  for (const { stamp, cells } of lines) {
    const values = chosen.map((i, k) => toNumber(cells[i] ?? '', comma) * factor[k]);
    if (values.some(Number.isNaN)) continue;
    const wall = wallOf(stamp);
    const prev = rows.length ? rows[rows.length - 1].t : -Infinity;
    let t: number;
    if (stamp.offsetMin !== null) t = wall - stamp.offsetMin * MIN;
    else if (utcHeader) t = wall;
    else if (winterTime) t = wall - HOUR;
    else {
      t = toUtc(wall);
      if (t <= prev && toWall(t + HOUR) === wall) t += HOUR; // the second time round in the autumn hour
    }
    if (t <= prev) continue; // the same time twice
    for (let k = 0; last && k < values.length; k++) {
      if (values[k] > last[k]) rises[k]++;
      else if (values[k] < last[k]) drops[k]++;
    }
    last = values;
    const sum = (from: number, to: number) => values.slice(from, to).reduce((a, b) => a + b, 0);
    rows.push({ t, imp: sum(0, imports.length), exp: sum(imports.length, values.length) });
  }
  if (rows.length < 2) return 'no-numbers';
  // meter readings only go up, apart from a new meter now and then
  return { rows, readings: rises.some((n) => n > 0) && drops.every((n) => n <= 3) };
}

/**
 * The last 12 months in the table, as kWh per quarter-hour on the engine's grid.
 * shortcut: interval rows are read as stamped at their start; detect end-stamped files if a supplier format needs it
 */
export function toUsage(table: Table, c: Columns): { ok: true; usage: Usage } | { ok: false; problem: Problem } {
  const fail = (problem: Problem) => ({ ok: false as const, problem });
  const read = readRows(table, c);
  if (typeof read === 'string') return fail(read);
  const { rows, readings } = read;
  if (!readings && rows.some((r) => r.imp < 0 || r.exp < 0)) return fail('implausible');

  const steps = Float64Array.from(rows.slice(1), (r, i) => r.t - rows[i].t).sort();
  const step = steps[steps.length >> 1];
  if (step > 26 * HOUR) return fail('too-coarse');
  const daily = step > HOUR;
  const stepEnd = (t: number) => (daily ? toUtc(toWall(t) + DAY) : t + step);

  const intervals = rows.flatMap((r, i) => {
    const next = rows[i + 1];
    if (readings) {
      if (!next) return [];
      return [{ from: r.t, to: next.t, imp: Math.max(0, next.imp - r.imp), exp: Math.max(0, next.exp - r.exp) }];
    }
    const to = next && next.t - r.t <= 1.5 * step ? next.t : stepEnd(r.t);
    return [{ from: r.t, to, imp: r.imp, exp: r.exp }];
  });

  // 12 months, ending at the first Dutch midnight at or after the last covered moment
  const covered = intervals[intervals.length - 1].to;
  let endWall = Math.ceil(toWall(covered) / DAY) * DAY;
  if (dateOf(endWall).endsWith('-02-29')) endWall += DAY;
  const e = new Date(endWall);
  const startWall = Date.UTC(e.getUTCFullYear() - 1, e.getUTCMonth(), e.getUTCDate());
  const start = toUtc(startWall);
  const n = (toUtc(endWall) - start) / SLOT;

  const imp = new Float64Array(n);
  const exp = new Float64Array(n);
  const filled = new Uint8Array(n);
  const gap = new Uint8Array(n).fill(1);
  for (const v of intervals) {
    const length = v.to - v.from;
    const long = length > Math.max(2 * HOUR, 2 * step);
    const lastSlot = Math.min(n, Math.ceil((v.to - start) / SLOT));
    for (let s = Math.max(0, Math.floor((v.from - start) / SLOT)); s < lastSlot; s++) {
      const slotStart = start + s * SLOT;
      const share = (Math.min(v.to, slotStart + SLOT) - Math.max(v.from, slotStart)) / length;
      imp[s] += v.imp * share;
      exp[s] += v.exp * share;
      filled[s] = 1;
      if (!long) gap[s] = 0;
    }
  }
  const gapDays = gap.reduce((a, b) => a + b, 0) / SLOTS_PER_DAY;
  if (gapDays > MAX_GAP_DAYS) return fail(covered - Math.max(start, rows[0].t) < 335 * DAY ? 'too-short' : 'gaps');
  const WEEK = 7 * SLOTS_PER_DAY;
  for (let s = 0; s < n; s++) {
    if (filled[s]) continue;
    // the same time of the same weekday, in the nearest week that has it
    let from = s;
    for (let k = WEEK; !filled[from]; k += WEEK) from = filled[s - k] ? s - k : filled[s + k] ? s + k : s;
    imp[s] = imp[from];
    exp[s] = exp[from];
  }

  const grid = (values: Float64Array) => toLocalGrid(Array.from(values, (value, s) => ({ utcMs: start + s * SLOT, value })), 15, 'split');
  const impGrid = grid(imp);
  const measured: Measured = {
    resolution: daily ? 'day' : 'quarter',
    imp: impGrid.values,
    exp: grid(exp).values,
    firstLocalDate: impGrid.firstLocalDate,
  };
  const importKwh = measured.imp.reduce((a, b) => a + b, 0);
  const exportKwh = measured.exp.reduce((a, b) => a + b, 0);
  if (importKwh === 0 || importKwh > MAX_KWH || exportKwh > MAX_KWH) return fail('implausible');
  return { ok: true, usage: { measured, importKwh, exportKwh, from: dateOf(startWall), to: dateOf(endWall - DAY), gapDays: Math.round(gapDays) } };
}

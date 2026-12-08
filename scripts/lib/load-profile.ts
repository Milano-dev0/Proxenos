// SPDX-License-Identifier: AGPL-3.0-or-later
// Pure helpers for scripts/build-load-profile.ts (Het Normo standard profiles, CSV, CET clock).
import { toLocalGrid } from '../../src/engine/time';

const Q = 900_000;
const ROW = /^(\d{2})-(\d{2})-(\d{4}) (\d{2}):(\d{2});/;

/** UTC ms of the start of a quarter whose CET (UTC+1, no DST) end time is written as "dd-mm-yyyy HH:MM". */
function cetEndToUtcStart(m: RegExpExecArray): number {
  return Date.UTC(+m[3], +m[2] - 1, +m[1], +m[4], +m[5]) - 3_600_000 - Q;
}

/** One column of the profile CSV as UTC quarter-hour points. The column is found by its header suffix. */
export function parseProfileCsv(csv: string, column: string): { utcMs: number; value: number }[] {
  const lines = csv.split(/\r?\n/);
  const col = lines[0].split(';').findIndex((c) => c.endsWith(`_${column}`));
  if (col < 0) throw new Error(`column ${column} not found`);
  const out: { utcMs: number; value: number }[] = [];
  for (const line of lines) {
    const m = ROW.exec(line);
    if (!m) continue; // header lines
    out.push({ utcMs: cetEndToUtcStart(m), value: Number(line.split(';')[col]) });
  }
  return out;
}

/** A 0/1 column file without timestamps (e.g. 2027_Night.csv): one value per CET quarter-hour from 1 January. */
export function parseFlagCsv(csv: string, year: number): { utcMs: number; value: number }[] {
  const start = Date.UTC(year - 1, 11, 31, 23, 0);
  return csv
    .split(/\r?\n/)
    .filter((l) => l.trim() !== '')
    .map((l, i) => ({ utcMs: start + i * Q, value: Number(l.trim()) }));
}

/**
 * Profile on the local grid as integer fractions summing to exactly 1e9. The DST conversion copies the
 * missing spring hour and drops the repeated autumn hour, so the result is renormalised; the rounding
 * remainder goes to the largest slot.
 */
export function toFractions(points: { utcMs: number; value: number }[]): number[] {
  const { values } = toLocalGrid(points, 15, 'split');
  const total = values.reduce((a, b) => a + b, 0);
  const out = Array.from(values, (v) => Math.round((v / total) * 1e9));
  const rest = 1e9 - out.reduce((a, b) => a + b, 0);
  out[out.indexOf(Math.max(...out))] += rest;
  return out;
}

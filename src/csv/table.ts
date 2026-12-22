// SPDX-License-Identifier: AGPL-3.0-or-later
// CSV text -> a table, and which columns hold the time and the energy.
import Papa from 'papaparse';

export interface Table {
  header: string[];
  rows: string[][];
}
/** Column indexes; -1 and [] mean not found. Two import or export columns are two tariffs, to be added up. */
export interface Columns {
  time: number;
  imp: number[];
  exp: number[];
}
export type Format = 'p1' | 'kwh-meter' | 'gas-water' | 'unknown';

/** A wall-clock time; `offsetMin` only when the file states one (`Z` or `+02:00`). */
export interface Stamp {
  y: number;
  m: number;
  d: number;
  min: number;
  offsetMin: number | null;
}

const STAMP = /^(?:(\d{4})[-/](\d{1,2})[-/](\d{1,2})|(\d{1,2})[-/](\d{1,2})[-/](\d{4}))(?:[T ]+(\d{1,2}):(\d{2})(?::\d{2}(?:\.\d+)?)? ?(Z|[+-]\d{2}:?\d{2})?)?$/;

/** Dates are year-month-day or day-month-year; never month first, this is a Dutch tool. */
export function parseStamp(cell: string): Stamp | null {
  const p = STAMP.exec(cell.trim());
  if (!p) return null;
  const [y, m, d] = p[1] ? [+p[1], +p[2], +p[3]] : [+p[6], +p[5], +p[4]];
  const [h, min] = [+(p[7] ?? 0), +(p[8] ?? 0)];
  if (m < 1 || m > 12 || d < 1 || d > new Date(Date.UTC(y, m, 0)).getUTCDate() || min > 59) return null;
  if (h > 23 && !(h === 24 && min === 0)) return null; // 24:00 is the end of the day
  const z = p[9];
  const offsetMin = !z ? null : z === 'Z' ? 0 : (z[0] === '-' ? -1 : 1) * (+z.slice(1, 3) * 60 + +z.slice(-2));
  return { y, m, d, min: h * 60 + min, offsetMin };
}

/** Null when the text has no two rows with a time in them. */
export function readTable(text: string): Table | null {
  // Papa's own guess can't choose between ; and , when the numbers have decimal commas
  const top = text.split('\n', 10).join('\n');
  const delimiter = [';', '\t'].find((c) => top.includes(c)) ?? ',';
  const all = Papa.parse<string[]>(text.replace(/^\uFEFF/, ''), { delimiter, skipEmptyLines: 'greedy' }).data;
  // the data starts where a time is followed by more times below it, not at a loose date above the header
  const first = all.findIndex((r, i) => {
    const time = timeColumn(r);
    const below = all.slice(i + 1, i + 3);
    return time >= 0 && below.length > 0 && below.every((b) => parseStamp(b[time] ?? ''));
  });
  if (first < 0) return null;
  const rows = joinDateAndTime(all.slice(first));
  const names = first > 0 ? all[first - 1] : [];
  return { header: rows[0].map((_, i) => names[i]?.trim() || `Kolom ${i + 1}`), rows };
}

const timeColumn = (row: string[]) => row.findIndex((c) => parseStamp(c));

/** A file with the date in one column and the time in another: put both in the date column. */
function joinDateAndTime(rows: string[][]): string[][] {
  const date = timeColumn(rows[0]);
  const time = rows[0].findIndex((c) => /^\s*\d{1,2}:\d{2}(:\d{2})?\s*$/.test(c));
  if (time < 0 || rows[0][date].includes(':')) return rows;
  return rows.map((r) => r.map((c, i) => (i === date ? `${c.trim()} ${r[time]?.trim() ?? ''}` : c)));
}

const EXPORT = /export|terug|feed|retour|injectie/i;
const IMPORT = /import|verbruik|levering|afname|consum/i;
const NOT_ENERGY = /max w|gas|water|m3|m³|€|eur|kosten|cost|prijs|price/i;

export function detect({ header, rows }: Table): { format: Format; columns: Columns } {
  const pick = (test: (h: string) => boolean) => {
    const found = header.flatMap((h, i) => (!NOT_ENERGY.test(h) && test(h) ? [i] : []));
    const sum = found.find((i) => /tota/i.test(header[i]));
    return sum === undefined ? found.slice(0, 2) : [sum]; // two tariffs, or their total
  };
  const columns = { time: timeColumn(rows[0]), imp: pick((h) => IMPORT.test(h) && !EXPORT.test(h)), exp: pick((h) => EXPORT.test(h)) };
  const has = (re: RegExp) => header.some((h) => re.test(h));
  let format: Format = 'unknown';
  if (has(/^import t\d kwh$/i) && has(/^export t\d kwh$/i)) format = 'p1';
  else if (has(/^import kwh$/i) && has(/^export kwh$/i)) format = 'kwh-meter';
  else if (!columns.imp.length && !columns.exp.length && has(/gas|water/i)) format = 'gas-water';
  return { format, columns };
}

/** Whether these cells use a decimal comma. With both signs in one cell, the last one is the decimal sign. */
export function decimalComma(cells: string[]): boolean {
  let comma = false;
  for (const c of cells) {
    if (!c.includes(',')) continue;
    if (c.includes('.')) return c.lastIndexOf(',') > c.lastIndexOf('.');
    comma = true;
  }
  return comma;
}

/** NaN for an empty cell, 'null' or text. */
export function toNumber(cell: string, comma: boolean): number {
  const t = comma ? cell.replaceAll('.', '').replace(',', '.') : cell.replaceAll(',', '');
  return /^\s*-?\d+(\.\d+)?(e-?\d+)?\s*$/i.test(t) ? Number(t) : NaN;
}

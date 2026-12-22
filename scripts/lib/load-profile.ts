// SPDX-License-Identifier: AGPL-3.0-or-later
// Pure helpers for scripts/build-load-profile.ts: the average day of real homes, scaled to the use per month.
import { SLOTS, SLOTS_PER_DAY, slotIndex, weekdaysOf } from '../../src/engine/time';

/**
 * kWh per month of a home on gas without solar panels, 2023 (rounded to 10 by CBS).
 * CBS, "Verbeterd inzicht in energieverbruik van woningen met slimme-metergegevens" (2025), table 4.5, checked 2026-12-22:
 * https://www.cbs.nl/nl-nl/longread/discussion-papers/2025/verbeterd-inzicht-in-energieverbruik-van-woningen-met-slimme-metergegevens?onepage=true
 */
export const CBS_MONTHLY_KWH = [220, 190, 200, 190, 180, 180, 180, 170, 180, 190, 210, 230];

/** kW per quarter-hour of an average weekday, Saturday and Sunday. */
export type DayShapes = [number[], number[], number[]];

const rowsOf = (csv: string) => csv.replace(/^\uFEFF/, '').trim().split(/\r?\n/).map((l) => l.split(';'));

/** Columns in the demand file of the homes listed as without solar panels or an EV, on gas (about 10 do feed in a little). */
export function homeColumns(characteristicsCsv: string, demandHeader: string): number[] {
  const [names, ...homes] = rowsOf(characteristicsCsv);
  const [header] = rowsOf(demandHeader);
  const is = (home: string[], column: string, value: string) => home[names.indexOf(column)] === value;
  const ids = homes.filter((h) => is(h, 'PV', 'No') && is(h, 'EV', 'No') && is(h, 'Heating', 'Gas')).map((h) => h[0]);
  if (!ids.length) throw new Error('no homes without panels or EV on gas: has the file changed?');
  return ids.map((id) => {
    const i = header.indexOf(id);
    if (i < 0) throw new Error(`${id} has no column in the demand file`);
    return i;
  });
}

/**
 * Average day over the chosen columns. The file is on the Dutch clock and labels a quarter-hour by its end;
 * its first row has no usage yet.
 */
export function dayShapes(demandCsv: string, columns: number[]): DayShapes {
  const total = [0, 1, 2].map(() => new Array<number>(SLOTS_PER_DAY).fill(0));
  const days = [0, 1, 2].map(() => new Array<number>(SLOTS_PER_DAY).fill(0));
  for (const row of rowsOf(demandCsv).slice(2)) {
    const [d, m, y] = row[0].split('-').map(Number);
    const [h, min] = row[1].split(':').map(Number);
    const start = new Date(Date.UTC(y, m - 1, d, h, min - 15)); // UTC fields hold the Dutch clock
    const kind = kindOfDay(start.getUTCDay());
    const q = start.getUTCHours() * 4 + start.getUTCMinutes() / 15;
    for (const i of columns) {
      const kw = row[i]?.trim() ? Number(row[i]) : NaN;
      if (!(kw >= 0)) throw new Error(`${row[0]} ${row[1]}, column ${i}: "${row[i]}" is not a usage`);
      total[kind][q] += kw / columns.length;
    }
    days[kind][q]++;
  }
  if (days.some((k) => k.includes(0))) throw new Error('no data for part of a weekday, Saturday or Sunday');
  return total.map((k, kind) => k.map((v, q) => v / days[kind][q])) as DayShapes;
}

const kindOfDay = (weekday: number) => (weekday === 0 ? 2 : weekday === 6 ? 1 : 0);

/**
 * The year on the 2027 calendar as integer fractions summing to exactly 1e9; the rounding remainder goes to the
 * largest slot.
 * shortcut: every month has the same day rhythm (July-October), only its total differs, and public holidays count as
 * their weekday; use a dataset of a full year if winter evenings turn out to matter
 */
export function toFractions(shapes: DayShapes, monthlyKwh: number[]): number[] {
  const kinds = Array.from(weekdaysOf('2027-01-01'), kindOfDay);
  const year = kinds.flatMap((k) => shapes[k]);
  const yearKwh = monthlyKwh.reduce((a, b) => a + b, 0);
  const out = monthlyKwh.flatMap((kwh, m) => {
    const month = year.slice(...monthSlots(m));
    const total = month.reduce((a, b) => a + b, 0);
    return month.map((v) => Math.round((v / total) * (kwh / yearKwh) * 1e9));
  });
  const rest = 1e9 - out.reduce((a, b) => a + b, 0);
  out[out.indexOf(Math.max(...out))] += rest;
  return out;
}

const monthSlots = (m: number): [number, number] => [slotIndex(m + 1, 1, 0), m === 11 ? SLOTS : slotIndex(m + 2, 1, 0)];

/** Problems that must stop the build; empty when the profile is fine. */
export function checkProfile(fractionsE9: number[], monthlyKwh: number[]): string[] {
  if (fractionsE9.length !== SLOTS) return [`expected ${SLOTS} quarter-hours, got ${fractionsE9.length}`];
  const problems: string[] = [];
  const bad = fractionsE9.findIndex((v) => !Number.isInteger(v) || v <= 0);
  if (bad >= 0) problems.push(`no usage or no integer at slot ${bad}: ${fractionsE9[bad]}`);
  const total = fractionsE9.reduce((a, b) => a + b, 0);
  if (total !== 1e9) problems.push(`the sum is ${total}, not 1e9`);
  const yearKwh = monthlyKwh.reduce((a, b) => a + b, 0);
  monthlyKwh.forEach((kwh, m) => {
    const share = fractionsE9.slice(...monthSlots(m)).reduce((a, b) => a + b, 0) / 1e9;
    if (Math.abs(share - kwh / yearKwh) > 1e-4) problems.push(`month ${m + 1} has ${(share * 100).toFixed(2)}% of the year`);
  });
  return problems;
}

// SPDX-License-Identifier: AGPL-3.0-or-later
// Pure helpers for scripts/fetch-prices.ts: periods, quarter-hours, gap filling, file format and checks.
import { DAYS, SLOTS, SLOTS_PER_DAY, slotIndex, toLocalGrid } from '../../src/engine/time';

const Q = 900_000;
const TZ = 'Europe/Amsterdam';

export interface PriceFile {
  source: 'energy-charts.info';
  license: 'CC BY 4.0';
  credit: string;
  fetchedOn: string;
  from: string;
  to: string; // exclusive
  resolution: 'mixed' | '15min' | '60min';
  filledDays: string[];
  centsPerMwh: number[]; // 35,040 integers on the local grid, €/MWh x 100
}

const dateFmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });
const localDate = (utcMs: number) => dateFmt.format(utcMs);

/** UTC ms of 00:00 Amsterdam time on an ISO date (CET or CEST). */
export function localMidnightUtc(isoDate: string): number {
  const [y, m, d] = isoDate.split('-').map(Number);
  for (const offsetH of [1, 2]) {
    const t = Date.UTC(y, m - 1, d) - offsetH * 3_600_000;
    const hour = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', hourCycle: 'h23' }).format(t);
    if (hour === '00' && localDate(t) === isoDate) return t;
  }
  throw new Error(`localMidnightUtc: no midnight for ${isoDate}`);
}

/** Three back-to-back 12-month periods ending with the last full month, newest first. */
export function periodsFor(today: Date): { from: string; to: string }[] {
  const iso = (y: number, m: number) => `${y + Math.floor(m / 12)}-${String((m % 12) + 1).padStart(2, '0')}-01`;
  const y = today.getUTCFullYear();
  const m = today.getUTCMonth(); // the current month is not full yet: it is the exclusive end
  return [0, 1, 2].map((k) => ({ from: iso(y - k - 1, m), to: iso(y - k, m) }));
}

/**
 * Hourly prices become four equal quarter-hours; quarter-hour prices pass through. A price covers only its
 * own resolution (15 or 60 min): when timestamps are omitted, the rest up to the next one is a gap (null)
 * for fillGaps to fill and list, never the price before it stretched over.
 */
export function toQuarters(unixSeconds: number[], price: (number | null)[]): { utcMs: number; value: number | null }[] {
  const out: { utcMs: number; value: number | null }[] = [];
  let own = 0; // ms one price covers
  for (let i = 0; i < unixSeconds.length; i++) {
    const t = unixSeconds[i] * 1000;
    const step = i + 1 < unixSeconds.length ? (unixSeconds[i + 1] - unixSeconds[i]) * 1000 : own;
    // prices only get finer (hourly until Oct 2025): once quarter-hourly, an hour step is three missing quarters
    if (step === Q || (step === 4 * Q && own !== Q)) own = step;
    else if (own === 0) own = step % (4 * Q) === 0 ? 4 * Q : Q; // first point is followed by a gap
    for (let s = t; s < t + step; s += Q) out.push({ utcMs: s, value: s < t + own ? price[i] : null });
  }
  return out;
}

/** The period's resolution label. As in toQuarters, hour steps after the first quarter-hour step are gaps. */
export function resolutionOf(unixSeconds: number[]): PriceFile['resolution'] {
  const steps = unixSeconds.slice(1).map((t, i) => t - unixSeconds[i]);
  const firstQuarter = steps.indexOf(900);
  return firstQuarter < 0 ? '60min' : steps.slice(0, firstQuarter).includes(3600) ? 'mixed' : '15min';
}

/** A missing price takes the value from the same slot a day earlier. */
export function fillGaps(points: { utcMs: number; value: number | null }[]): {
  points: { utcMs: number; value: number }[];
  filledDays: string[];
} {
  const days = new Set<string>();
  const out = points.map((p) => ({ utcMs: p.utcMs, value: p.value }));
  out.forEach((p, i) => {
    if (p.value !== null && Number.isFinite(p.value)) return;
    if (i < 96) throw new Error('fillGaps: missing price on the first day');
    p.value = out[i - 96].value;
    days.add(localDate(p.utcMs));
  });
  return { points: out as { utcMs: number; value: number }[], filledDays: [...days] };
}

export function toPriceFile(points: { utcMs: number; value: number }[], meta: { from: string; to: string; fetchedOn: string; resolution?: PriceFile['resolution']; filledDays?: string[] }): PriceFile {
  const { values } = toLocalGrid(points, 15, 'repeat');
  return {
    source: 'energy-charts.info',
    license: 'CC BY 4.0',
    credit: 'Energy-Charts.info, Bundesnetzagentur | SMARD.de (CC BY 4.0); converted to quarter-hours on a local-clock grid',
    fetchedOn: meta.fetchedOn,
    from: meta.from,
    to: meta.to,
    resolution: meta.resolution ?? '15min',
    filledDays: meta.filledDays ?? [],
    centsPerMwh: Array.from(values, (v) => Math.round(v * 100)),
  };
}

const MAX_CHANGED = 3 * SLOTS_PER_DAY; // as many days as may be filled in
const TINY = 100; // cents per MWh = 0.1 cent per kWh: the source corrects prices by this much without changing any advice

/** Quarter-hours of the dates that both files cover, but with a clearly different price. */
function changedSlots(f: PriceFile, previous: PriceFile): number {
  // a period is 12 months from the first of a month: its year for each of the months on the grid
  const yearOf = ({ from }: PriceFile, month: number) => {
    const [y, m] = from.split('-').map(Number);
    return month >= m ? y : y + 1;
  };
  let changed = 0;
  for (let month = 1; month <= 12; month++) {
    if (yearOf(f, month) !== yearOf(previous, month)) continue;
    const end = month === 12 ? DAYS * SLOTS_PER_DAY : slotIndex(month + 1, 1, 0);
    for (let i = slotIndex(month, 1, 0); i < end; i++) if (Math.abs(f.centsPerMwh[i] - previous.centsPerMwh[i]) > TINY) changed++;
  }
  return changed;
}

/** Problems that must stop the monthly refresh; empty when the file is fine. `previous` is the file it replaces. */
export function checkPrices(f: PriceFile, previous?: PriceFile): string[] {
  const problems: string[] = [];
  if (f.centsPerMwh.length !== SLOTS) problems.push(`expected ${SLOTS} quarter-hours, got ${f.centsPerMwh.length}`);
  // the harmonised day-ahead limits: -500 and +4,000 EUR/MWh. A real spike must not block the refresh.
  const bad = f.centsPerMwh.findIndex((v) => !Number.isInteger(v) || v < -50_000 || v > 400_000);
  if (bad >= 0) problems.push(`implausible or non-integer price at slot ${bad}: ${f.centsPerMwh[bad]}`);
  const average = f.centsPerMwh.reduce((a, b) => a + b, 0) / f.centsPerMwh.length / 100;
  if (!(average >= 10 && average <= 500)) problems.push(`implausible average: ${average.toFixed(2)} EUR/MWh`);
  const changed = previous ? changedSlots(f, previous) : 0;
  if (changed > MAX_CHANGED) {
    problems.push(
      `${changed} quarter-hours differ from the previous file on the same dates; ` +
        'if the source really corrected them, delete the old file and run again',
    );
  }
  if (f.filledDays.length > 3) problems.push(`too many filled days: ${f.filledDays.join(', ')}`);
  return problems;
}

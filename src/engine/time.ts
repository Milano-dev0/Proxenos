// SPDX-License-Identifier: AGPL-3.0-or-later
// One year = a fixed local-clock grid (Europe/Amsterdam) of 365 days x 96 quarter-hours.

export const DAYS = 365;
export const SLOTS_PER_DAY = 96;
export const SLOTS = DAYS * SLOTS_PER_DAY; // 35,040

export type Series = Float64Array;
export const series = (fill = 0): Series => new Float64Array(SLOTS).fill(fill);

const CUM_DAYS = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];

export function slotIndex(month: number, day: number, minuteOfDay: number): number {
  return (CUM_DAYS[month - 1] + day - 1) * SLOTS_PER_DAY + Math.floor(minuteOfDay / 15);
}

/** The Dutch clock's distance from UTC: the EU rule, much faster than Intl for a year of quarter-hours. */
export function amsterdamOffsetMin(utcMs: number): 60 | 120 {
  const y = new Date(utcMs).getUTCFullYear();
  const lastSunday = (month: number) => {
    const end = new Date(Date.UTC(y, month, 31)); // March and October have 31 days
    return Date.UTC(y, month, 31 - end.getUTCDay(), 1);
  };
  return utcMs >= lastSunday(2) && utcMs < lastSunday(9) ? 120 : 60;
}

function local(utcMs: number) {
  const t = new Date(utcMs + amsterdamOffsetMin(utcMs) * 60_000);
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate(), min: t.getUTCHours() * 60 + t.getUTCMinutes() };
}

const pad = (n: number) => String(n).padStart(2, '0');

/**
 * Put a 12-month UTC series onto the local grid. `repeat` copies an hourly value to its
 * quarters (prices); `split` divides it (energy). Feb 29 and the repeated autumn hour are
 * dropped; the missing spring hour is copied from the hour before.
 * ponytail: DST/leap normalised to a fixed local grid; upgrade to a UTC timeline if per-hour accuracy on 2 days/year matters
 */
export function toLocalGrid(
  points: { utcMs: number; value: number }[],
  stepMin: 15 | 60,
  mode: 'repeat' | 'split',
): { values: Series; firstLocalDate: string } {
  const per = stepMin / 15;
  const stepMs = stepMin * 60_000;
  // Strict input: equal steps, finite values, exactly one local year from 00:00 to 00:00.
  // With that, a gap or a repeated slot below can only come from the DST switch.
  for (let j = 0; j < points.length; j++) {
    if (!Number.isFinite(points[j].value)) throw new Error(`toLocalGrid: value at ${j} is not a number`);
    if (j > 0 && points[j].utcMs - points[j - 1].utcMs !== stepMs) throw new Error(`toLocalGrid: step at ${j} is not ${stepMin} min`);
  }
  const first = points.length ? local(points[0].utcMs) : null;
  const end = points.length ? local(points[points.length - 1].utcMs + stepMs) : null;
  if (!first || !end || first.min !== 0 || end.min !== 0 || end.y !== first.y + 1 || end.m !== first.m || end.d !== first.d) {
    throw new Error('toLocalGrid: input does not cover 12 months from local midnight');
  }
  const values = series(NaN);
  for (const p of points) {
    const t = local(p.utcMs);
    if (t.m === 2 && t.d === 29) continue;
    const s = slotIndex(t.m, t.d, t.min);
    if (!Number.isNaN(values[s])) continue; // repeated autumn hour: keep the first
    const v = mode === 'split' ? p.value / per : p.value;
    for (let k = 0; k < per; k++) values[s + k] = v;
  }
  let gap = 0;
  for (let i = 0; i < SLOTS; i++) {
    if (!Number.isNaN(values[i])) {
      gap = 0;
      continue;
    }
    if (++gap > 4 || i < 4) throw new Error('toLocalGrid: input does not cover 12 months');
    values[i] = values[i - 4]; // spring-forward gap
  }
  return { values, firstLocalDate: `${first.y}-${pad(first.m)}-${pad(first.d)}` };
}

/** Weekday (0 = Sunday) of each grid day, dated within the 12-month window starting at `firstLocalDate`. */
export function weekdaysOf(firstLocalDate: string): Uint8Array {
  const [y, m, d] = firstLocalDate.split('-').map(Number);
  const startIdx = CUM_DAYS[m - 1] + d - 1;
  const out = new Uint8Array(DAYS);
  for (let month = 1; month <= 12; month++) {
    const len = (CUM_DAYS[month] ?? DAYS) - CUM_DAYS[month - 1];
    for (let day = 1; day <= len; day++) {
      const idx = CUM_DAYS[month - 1] + day - 1;
      const year = idx >= startIdx ? y : y + 1;
      out[idx] = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
    }
  }
  return out;
}

// SPDX-License-Identifier: AGPL-3.0-or-later
// Pure helpers for scripts/build-solar-profiles.ts.

const H = 3_600_000;

/** "20230621:1211" -> UTC ms of 12:00 that day. PVGIS stamps each hourly value at HH:11 UTC. */
export function parsePvgisTime(t: string): number {
  const m = /^(\d{4})(\d{2})(\d{2}):(\d{2})\d{2}$/.exec(t);
  if (!m) throw new Error(`parsePvgisTime: unexpected stamp ${t}`);
  return Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4]);
}

/**
 * PVGIS returns a UTC calendar year; the local year starts one hour earlier (CET = UTC+1).
 * Both hours that change place are at midnight in winter, so the move loses no energy.
 */
export function toLocalYear(hourly: { utcMs: number; value: number }[]): { utcMs: number; value: number }[] {
  const last = hourly[hourly.length - 1];
  if (hourly[0].value !== 0 || last.value !== 0) throw new Error('toLocalYear: expected night (0) at both ends of the year');
  return [{ utcMs: hourly[0].utcMs - H, value: 0 }, ...hourly.slice(0, -1)];
}

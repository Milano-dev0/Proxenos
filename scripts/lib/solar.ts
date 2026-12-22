// SPDX-License-Identifier: AGPL-3.0-or-later
// Pure helpers for scripts/build-solar-profiles.ts.
import { SLOTS, SLOTS_PER_DAY, slotIndex } from '../../src/engine/time';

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

/** Plausible kWh per kWp per year in the Netherlands. */
const YIELD: Record<string, [number, number]> = { south: [850, 1100], eastWest: [650, 1000], east: [650, 1000], west: [650, 1000] };

/** Problems that must stop a refresh; empty when the profiles (Wh per kWp per quarter-hour) are fine. */
export function checkSolar(whPerKwp: Record<string, number[]>): string[] {
  const problems: string[] = [];
  for (const [name, [min, max]] of Object.entries(YIELD)) {
    const v = whPerKwp[name];
    if (v?.length !== SLOTS) {
      problems.push(`${name}: expected ${SLOTS} quarter-hours, got ${v?.length ?? 'none'}`);
      continue;
    }
    const bad = v.findIndex((x) => !Number.isInteger(x) || x < 0);
    if (bad >= 0) problems.push(`${name}: negative or non-integer value at slot ${bad}: ${v[bad]}`);
    const kwh = v.reduce((a, b) => a + b, 0) / 1000;
    if (!(kwh >= min && kwh <= max)) problems.push(`${name}: implausible yield of ${kwh.toFixed(0)} kWh per kWp`);
  }
  if (whPerKwp.south?.length === SLOTS) {
    // solar noon in De Bilt is about 13:40 CEST: catches a clock that is an hour off
    let energy = 0;
    let weighted = 0;
    for (let i = slotIndex(6, 1, 0); i < slotIndex(8, 1, 0); i++) {
      energy += whPerKwp.south[i];
      weighted += whPerKwp.south[i] * ((i % SLOTS_PER_DAY) * 15 + 7.5); // the middle of the quarter-hour
    }
    const noon = weighted / energy;
    const hhmm = `${Math.floor(noon / 60)}:${String(Math.floor(noon % 60)).padStart(2, '0')}`;
    if (!(noon > 13 * 60 + 25 && noon < 13 * 60 + 55)) problems.push(`south: the summer sun is centred on ${hhmm}, not about 13:40`);
  }
  return problems;
}

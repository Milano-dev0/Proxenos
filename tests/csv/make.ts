// SPDX-License-Identifier: AGPL-3.0-or-later
// Generated smart-meter exports in HomeWizard's layout. No real household's data.

export const P1_HEADER = 'time,Import T1 kWh,Import T2 kWh,Export T1 kWh,Export T2 kWh';

const amsterdam = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Amsterdam', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
});
/** 'YYYY-MM-DD HH:MM' on the Dutch clock. */
export const localTime = (utcMs: number) => amsterdam.format(utcMs).replace(',', '');
/** UTC of Dutch midnight on 'YYYY-MM-DD'. */
export function midnight(date: string): number {
  const utc = Date.parse(`${date}T00:00:00Z`);
  return [utc - 3_600_000, utc - 7_200_000].find((t) => localTime(t) === `${date} 00:00`)!;
}

export interface MakeOptions {
  from: string; // first day, 'YYYY-MM-DD'
  days: number;
  stepMin: 15 | 60 | 1440;
  header?: string;
  imp?: (i: number, utcMs: number) => number; // kWh used after row i
  exp?: (i: number, utcMs: number) => number;
}

/** Cumulative readings like the app writes them: T1 stands still, T2 counts; Dutch clock, so spring skips an hour and autumn repeats one. */
export function makeCsv({ from, days, stepMin, header = P1_HEADER, imp = () => 0.1, exp = () => 0.05 }: MakeOptions): string {
  const lines = [header];
  const start = midnight(from);
  const lastDay = new Date(Date.parse(`${from}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
  const end = midnight(lastDay);
  let a = 4651.328;
  let b = 7453.637;
  const row = (time: string) => lines.push(`${time},8352.236,${a.toFixed(3)},3095.875,${b.toFixed(3)}`);
  if (stepMin === 1440) {
    for (let i = 0; i < days; i++) {
      const date = new Date(Date.parse(`${from}T00:00:00Z`) + i * 86_400_000).toISOString().slice(0, 10);
      row(date);
      a += imp(i, midnight(date));
      b += exp(i, midnight(date));
    }
  } else {
    for (let t = start, i = 0; t < end; t += stepMin * 60_000, i++) {
      row(localTime(t));
      a += imp(i, t);
      b += exp(i, t);
    }
  }
  return `${lines.join('\n')}\n`;
}

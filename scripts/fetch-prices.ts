// SPDX-License-Identifier: AGPL-3.0-or-later
// Fetch three rolling 12-month day-ahead price periods (NL) from energy-charts.info into public/data/.
// Run: npm run data:prices
import { mkdirSync, writeFileSync } from 'node:fs';
import { checkPrices, fillGaps, localMidnightUtc, periodsFor, toPriceFile, toQuarters } from './lib/prices';

const API = 'https://api.energy-charts.info/price';
const today = new Date();
const fetchedOn = today.toISOString().slice(0, 10);
const dayBefore = (iso: string) => new Date(Date.parse(iso) - 86_400_000).toISOString().slice(0, 10);

mkdirSync('public/data', { recursive: true });
const periods = periodsFor(today);
for (const [n, p] of periods.entries()) {
  if (n > 0) await new Promise((r) => setTimeout(r, 31_000)); // the public API allows few calls per minute
  const url = `${API}?bzn=NL&start=${p.from}&end=${dayBefore(p.to)}`; // `end` is an inclusive day
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  const j = (await res.json()) as { license_info: string; unix_seconds: number[]; price: (number | null)[] };
  if (!j.license_info?.startsWith('CC BY 4.0')) throw new Error(`licence changed: ${j.license_info}`);

  const end = localMidnightUtc(p.to) / 1000;
  const keep = j.unix_seconds.map((t, i) => [t, j.price[i]] as const).filter(([t]) => t < end);
  const secs = keep.map(([t]) => t);
  const steps = new Set(secs.slice(1).map((t, i) => t - secs[i]).filter((d) => d === 900 || d === 3600)); // gaps are not a resolution
  const resolution = steps.size > 1 ? 'mixed' : steps.has(900) ? '15min' : '60min';
  const { points, filledDays } = fillGaps(toQuarters(secs, keep.map(([, v]) => v)));
  const file = toPriceFile(points, { ...p, fetchedOn, resolution, filledDays });

  const problems = checkPrices(file);
  if (problems.length) {
    console.error(`prices-p${n}: ${problems.join('; ')}`);
    process.exit(1);
  }
  writeFileSync(`public/data/prices-p${n}.json`, JSON.stringify(file));
  console.log(`prices-p${n}: ${p.from}..${p.to} ${resolution}, filled: ${filledDays.join(', ') || 'none'}`);
}

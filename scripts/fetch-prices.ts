// SPDX-License-Identifier: AGPL-3.0-or-later
// Fetch three rolling 12-month day-ahead price periods (NL) from energy-charts.info into public/data/.
// Run: npm run data:prices
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { addChange, PRICES } from '../src/app/changelog';
import { months } from '../src/app/format';
import { writeData } from './lib/data-file';
import { checkPrices, fillGaps, localMidnightUtc, periodsFor, resolutionOf, toPriceFile, toQuarters, type PriceFile } from './lib/prices';

const API = 'https://api.energy-charts.info/price';
const today = new Date();
const fetchedOn = today.toISOString().slice(0, 10);
const dayBefore = (iso: string) => new Date(Date.parse(iso) - 86_400_000).toISOString().slice(0, 10);

const pathOf = (n: number) => `public/data/prices-p${n}.json`;
const previous = (n: number) => (existsSync(pathOf(n)) ? (JSON.parse(readFileSync(pathOf(n), 'utf8')) as PriceFile) : undefined);
const files: PriceFile[] = [];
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
  const resolution = resolutionOf(secs);
  const { points, filledDays } = fillGaps(toQuarters(secs, keep.map(([, v]) => v)));
  const file = toPriceFile(points, { ...p, fetchedOn, resolution, filledDays });

  const problems = checkPrices(file, previous(n));
  if (problems.length) {
    console.error(`prices-p${n}: ${problems.join('; ')}`);
    process.exit(1);
  }
  files.push(file);
  console.log(`prices-p${n}: ${p.from}..${p.to} ${resolution}, filled: ${filledDays.join(', ') || 'none'}`);
}
// only now, so a failed period never leaves files from different months side by side
const old = previous(0);
const wrote = files.map((file, n) => writeData(pathOf(n), file));
if (!wrote.includes(true)) console.log('nothing new');
if (old && old.to !== files[0].to) {
  const log = 'CHANGELOG-assumptions.md';
  const span = (f: PriceFile) => months(f.from, f.to);
  const row = { date: fetchedOn, label: PRICES, old: span(old), now: span(files[0]), source: 'https://www.energy-charts.info/' };
  writeFileSync(log, addChange(readFileSync(log, 'utf8'), row));
}

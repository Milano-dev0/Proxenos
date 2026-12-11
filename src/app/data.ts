// SPDX-License-Identifier: AGPL-3.0-or-later
// The data files in public/data (written by the scripts in scripts/) -> the engine's RunData.
import type { Orientation, RunData, Series } from '../engine';

export interface PriceJson {
  from: string;
  to: string; // exclusive
  resolution: string;
  filledDays: string[];
  centsPerMwh: number[];
}
export interface SolarJson {
  whPerKwp: Record<Orientation, number[]>;
}
export interface ProfileJson {
  fractionsE9: number[];
}
export interface DataFiles {
  prices: [PriceJson, PriceJson, PriceJson];
  solar: SolarJson;
  profile: ProfileJson;
}
export interface Period {
  from: string;
  to: string;
  resolution: string;
  filledDays: string[];
}
export type LoadedData = RunData & { periods: Period[] };

const scaled = (xs: number[], div: number): Series => Float64Array.from(xs, (x) => x / div);

/** 'YYYY-MM-DD' exclusive end -> 'YYYY-MM' of the last month with prices. */
export function pricesThroughOf(to: string): string {
  const [y, m] = to.split('-').map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
}

export function toRunData(files: DataFiles): LoadedData {
  const [p0, p1, p2] = files.prices;
  return {
    prices: [p0, p1, p2].map((p) => scaled(p.centsPerMwh, 100 * 1000)) as [Series, Series, Series], // €/MWh x 100 -> €/kWh
    pricesThrough: pricesThroughOf(p0.to),
    loadFractions: scaled(files.profile.fractionsE9, 1e9),
    solarPerKwp: Object.fromEntries(
      Object.entries(files.solar.whPerKwp).map(([k, v]) => [k, scaled(v, 1000)]), // Wh -> kWh
    ) as Record<Orientation, Series>,
    periods: files.prices.map(({ from, to, resolution, filledDays }) => ({ from, to, resolution, filledDays })),
  };
}

const fetchJson = async (url: string): Promise<unknown> => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res.json();
};

/** Fetches the five data files (only when the user asks for a calculation). */
export async function loadRunData(get: (url: string) => Promise<unknown> = fetchJson): Promise<LoadedData> {
  const [p0, p1, p2, solar, profile] = await Promise.all(
    ['prices-p0', 'prices-p1', 'prices-p2', 'solar', 'load-profile'].map((f) => get(`/data/${f}.json`)),
  );
  return toRunData({ prices: [p0, p1, p2] as DataFiles['prices'], solar: solar as SolarJson, profile: profile as ProfileJson });
}

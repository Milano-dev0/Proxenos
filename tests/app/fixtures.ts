// SPDX-License-Identifier: AGPL-3.0-or-later
// Tiny stand-ins for the data files in public/data, in their JSON shapes.
import type { DataFiles } from '../../src/app/data';
import type { RunInput } from '../../src/engine/run';
import { SLOTS } from '../../src/engine/time';

const fill = (v: number) => new Array<number>(SLOTS).fill(v);
const price = (from: string, to: string, resolution: string) => ({
  source: 'energy-charts.info',
  license: 'CC BY 4.0',
  credit: 'test',
  fetchedOn: '2026-12-02',
  from,
  to,
  resolution,
  filledDays: from === '2025-12-01' ? ['2026-11-21'] : [],
  centsPerMwh: fill(12345),
});
// Wh per kWp per quarter-hour, sun between 10:00 and 18:00 local time: 1,000 kWh per kWp per year
const sunny = Array.from({ length: SLOTS }, (_, i) => (i % 96 >= 40 && i % 96 < 72 ? 1_000_000 / (32 * 365) : 0));

export const fixtureFiles = (): DataFiles => ({
  prices: [
    price('2025-12-01', '2026-12-01', '15min'),
    price('2024-12-01', '2025-12-01', 'mixed'),
    price('2023-12-01', '2024-12-01', '60min'),
  ],
  solar: { whPerKwp: { south: sunny, eastWest: sunny, east: sunny, west: sunny } },
  profile: { fractionsE9: fill(1e9 / SLOTS) },
});

export const validInput = (): RunInput => ({
  quick: { importNormalKwh: 2000, importDalKwh: 1000, exportKwh: 2000, kWp: 4, orientation: 'south' },
  contract: { kind: 'fixed', normalPerKwh: 0.3, dalPerKwh: 0.25, feedInPerKwh: 0.05, feedInCostPerKwh: 0, fixedPerYear: 0 },
  dal: 'nacht',
  flex: { washesPerWeek: 3, washKwh: 0.9, dishwasherDaytime: true, dishPerWeek: 5, dishKwh: 1, evKwhPerWeek: 0, evHomeDaytime: false },
});

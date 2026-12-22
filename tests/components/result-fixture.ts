// SPDX-License-Identifier: AGPL-3.0-or-later
import type { CalcResult } from '../../src/app/calc';
import type { CardId, CardResult } from '../../src/engine';

const card = (id: CardId, pess: number, expected: number, opt: number, bestLabel: string, over: Partial<CardResult> = {}): CardResult => ({
  id,
  pess,
  expected,
  opt,
  bestLabel,
  excluded: false,
  ...over,
});

/** The M2a reference household, cards deliberately out of order. */
export const referenceResult = (): CalcResult => ({
  cards: [
    card('batterij', -232, 5, 304, 'batterij 5 kWh + dynamisch + verschuiven', { paybackYears: 12.3 }),
    card('niets', 0, 0, 0, 'huidig contract'),
    card('wachten', 240, 300, 360, 'een jaar wachten'),
    card('verschuiven', 62, 78, 93, 'huidig contract + verschuiven'),
    card('dynamisch', -66, 117, 336, 'dynamisch + verschuiven'),
  ],
  verdict: { clear: false, contenders: ['verschuiven', 'dynamisch', 'batterij'] },
  pricesThrough: '2026-11',
  pvScaled: false,
  measured: null,
  usedEdits: ['roundTrip'],
  day: { load: new Array(96).fill(0.4), pv: new Array(96).fill(0.5) },
  periods: [
    { from: '2025-12-01', to: '2026-12-01', resolution: '15min', filledDays: ['2026-11-21'] },
    { from: '2024-12-01', to: '2025-12-01', resolution: 'mixed', filledDays: [] },
    { from: '2023-12-01', to: '2024-12-01', resolution: '60min', filledDays: [] },
  ],
  ms: 420,
});

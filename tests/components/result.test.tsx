// SPDX-License-Identifier: AGPL-3.0-or-later
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { CalcResult } from '../../src/app/calc';
import { Result } from '../../src/components/Result';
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
// the M2a reference household, cards deliberately out of order
export const referenceResult = (): CalcResult => ({
  cards: [
    card('batterij', -232, 5, 304, 'batterij 5 kWh + dynamisch + verschuiven', { paybackYears: 12.3 }),
    card('niets', 0, 0, 0, 'huidig contract'),
    card('wachten', 0, 0, 240, 'een jaar wachten'),
    card('verschuiven', 62, 78, 93, 'huidig contract + verschuiven'),
    card('dynamisch', -66, 117, 336, 'dynamisch + verschuiven'),
  ],
  verdict: { clear: false, contenders: ['verschuiven', 'dynamisch', 'batterij', 'wachten'] },
  pricesThrough: '2026-11',
  pvScaled: false,
  usedEdits: ['roundTrip'],
  day: { load: new Array(96).fill(0.4), pv: new Array(96).fill(0.5) },
  periods: [
    { from: '2025-12-01', to: '2026-12-01', resolution: '15min', filledDays: ['2026-11-21'] },
    { from: '2024-12-01', to: '2025-12-01', resolution: 'mixed', filledDays: [] },
    { from: '2023-12-01', to: '2024-12-01', resolution: '60min', filledDays: [] },
  ],
  ms: 420,
});

const out = renderToStaticMarkup(<Result result={referenceResult()} />).replaceAll(' ', ' ');
const text = out.replace(/<[^>]+>/g, ' ');

describe('Result', () => {
  it('shows the five options with shifting before the battery', () => {
    const order = ['Niets doen', 'Verbruik verschuiven', 'Dynamisch contract', 'Thuisbatterij', 'Een jaar wachten'].map((t) =>
      out.indexOf(`>${t}</h3>`),
    );
    expect(order.every((i) => i > 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it('gives each option its range in words and its best variant', () => {
    expect(text).toContain('Tussen € 65 per jaar extra kosten en € 335 per jaar besparing, waarschijnlijk rond € 115 besparing');
    expect(text).toContain('Beste keuze binnen deze optie: dynamisch + verschuiven');
  });

  it('shows the battery payback and what waiting gains besides money', () => {
    expect(text).toContain('Terugverdientijd: ongeveer 12 jaar');
    expect(text).toContain('Na een jaar heb je je eerste jaarafrekening zonder salderen en weet je beter wat je verbruikt.');
  });

  it('shows the price date and the notes', () => {
    expect(text).toContain('prijsdata t/m november 2026');
    expect(text).toContain('Met jouw eigen waarde voor: rendement van de batterij.');
  });

  it('never shows NaN or undefined', () => {
    expect(text).not.toMatch(/NaN|undefined/);
  });
});

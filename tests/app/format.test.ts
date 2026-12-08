// SPDX-License-Identifier: AGPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import {
  bestCard,
  CARD_TITLES,
  euro,
  monthText,
  notesText,
  paybackText,
  rangeText,
  verdictText,
} from '../../src/app/format';
import type { CardId, CardResult, Verdict } from '../../src/engine';

const plain = (s: string | null) => s?.replaceAll(' ', ' ') ?? null;
const card = (id: CardId, pess: number, expected: number, opt: number, over: Partial<CardResult> = {}): CardResult => ({
  id,
  pess,
  expected,
  opt,
  bestLabel: id,
  excluded: false,
  ...over,
});
const reference = (): CardResult[] => [
  card('niets', 0, 0, 0),
  card('verschuiven', 62, 78, 93),
  card('dynamisch', -66, 117, 336),
  card('batterij', -232, 5, 304, { paybackYears: 12.3 }),
  card('wachten', 0, 0, 240),
];

describe('titles and amounts', () => {
  it('names the five options', () => {
    expect(Object.values(CARD_TITLES)).toEqual(['Niets doen', 'Verbruik verschuiven', 'Dynamisch contract', 'Thuisbatterij', 'Een jaar wachten']);
  });

  it('rounds to €5 in Dutch format, the sign goes into words', () => {
    expect(plain(euro(1234))).toBe('€ 1.235');
    expect(plain(euro(-66))).toBe('€ 65');
  });
});

describe('rangeText', () => {
  it('a saving', () => {
    expect(plain(rangeText(card('verschuiven', 40, 80, 120)))).toBe('bespaart tussen € 40 en € 120 per jaar, waarschijnlijk rond € 80');
  });

  it('a cost', () => {
    expect(plain(rangeText(card('batterij', -120, -80, -40)))).toBe('kost tussen € 40 en € 120 per jaar extra, waarschijnlijk rond € 80');
  });

  it('a range from cost to saving', () => {
    expect(plain(rangeText(card('dynamisch', -66, 117, 336)))).toBe(
      'tussen € 65 per jaar extra kosten en € 335 per jaar besparing, waarschijnlijk rond € 115 besparing',
    );
  });

  it('a range from cost to saving that probably costs', () => {
    expect(plain(rangeText(card('batterij', -232, -40, 304)))).toBe(
      'tussen € 230 per jaar extra kosten en € 305 per jaar besparing, waarschijnlijk rond € 40 extra kosten',
    );
  });

  it('no change at all', () => {
    expect(rangeText(card('niets', 0, 0, 0))).toBe('verandert niets aan je kosten');
  });

  it('an option the household already has', () => {
    expect(rangeText(card('dynamisch', 0, 0, 0, { excluded: true }))).toBe('dit heb je al');
  });
});

describe('paybackText', () => {
  it('rounds to whole years, caps at 30, and is absent without a battery', () => {
    expect(paybackText(card('batterij', 0, 0, 0, { paybackYears: 12.3 }))).toBe('Terugverdientijd: ongeveer 12 jaar');
    expect(paybackText(card('batterij', 0, 0, 0, { paybackYears: 31 }))).toBe('Terugverdientijd: meer dan 30 jaar');
    expect(paybackText(card('niets', 0, 0, 0))).toBeNull();
  });
});

describe('verdictText', () => {
  const cards = reference();

  it('a clear winner', () => {
    const verdict: Verdict = { clear: true, winner: 'dynamisch', contenders: ['dynamisch'] };
    expect(plain(verdictText({ cards, verdict }))).toBe('Advies: een dynamisch contract bespaart je naar schatting € 115 per jaar.');
  });

  it('doing nothing wins', () => {
    const verdict: Verdict = { clear: true, winner: 'niets', contenders: ['niets'] };
    expect(verdictText({ cards, verdict })).toBe('Advies: niets veranderen. Geen van de andere opties levert zeker meer op.');
  });

  it('too close to call', () => {
    const verdict: Verdict = { clear: false, contenders: ['verschuiven', 'dynamisch', 'batterij'] };
    expect(verdictText({ cards, verdict })).toBe(
      'Het verschil is te klein om zeker te zijn. Deze opties komen het meest in de buurt: verbruik verschuiven, dynamisch contract en thuisbatterij.',
    );
  });
});

describe('bestCard', () => {
  it('is the winner when the advice is clear', () => {
    expect(bestCard({ cards: reference(), verdict: { clear: true, winner: 'verschuiven', contenders: ['verschuiven'] } })).toBe('verschuiven');
  });

  it('is otherwise the option with the highest expected saving, skipping one the household already has', () => {
    const cards = reference().map((c) => (c.id === 'dynamisch' ? { ...c, excluded: true } : c));
    expect(bestCard({ cards, verdict: { clear: false, contenders: [] } })).toBe('verschuiven');
  });
});

describe('notes and dates', () => {
  it('explains scaled-up panels', () => {
    expect(notesText({ pvScaled: true, usedEdits: [] }).join(' ')).toContain('meer zonnepanelen');
  });

  it('lists the user’s own values', () => {
    expect(notesText({ pvScaled: false, usedEdits: ['feedInCost', 'roundTrip'] })).toEqual([
      'Met jouw eigen waarde voor: terugleverkosten en rendement van de batterij.',
    ]);
  });

  it('writes a month in Dutch', () => {
    expect(monthText('2026-11')).toBe('november 2026');
  });
});

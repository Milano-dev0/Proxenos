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
  card('wachten', 240, 300, 360),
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

describe('rangeText for waiting a year', () => {
  it('is a one-off price drop, never a yearly saving', () => {
    const t = plain(rangeText(card('wachten', 240, 300, 360)));
    expect(t).toBe('een batterij is dan naar verwachting eenmalig tussen € 240 en € 360 goedkoper');
    expect(t).not.toContain('per jaar');
  });

  it('one amount when the user filled in the prices', () => {
    expect(plain(rangeText(card('wachten', 320, 320, 320)))).toBe('een batterij is dan naar verwachting eenmalig ongeveer € 320 goedkoper');
  });

  it('no price drop expected', () => {
    expect(rangeText(card('wachten', 0, 0, 0))).toBe('een batterij is dan naar verwachting niet goedkoper');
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

  it('the battery leads, but by less than its price may drop', () => {
    const verdict: Verdict = { clear: false, wait: true, contenders: ['batterij'] };
    expect(verdictText({ cards, verdict })).toBe(
      'Advies: wacht nog een jaar met een thuisbatterij. Die bespaart je per jaar het meest, maar wordt waarschijnlijk goedkoper. ' +
        'Dat kan meer schelen dan nu al kopen. Het beste tot die tijd: een dynamisch contract.',
    );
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

  it('never is waiting: its one-off amount does not compare with a yearly saving', () => {
    expect(bestCard({ cards: reference(), verdict: { clear: false, contenders: [] } })).toBe('dynamisch');
  });

  it('is a battery only when its lead is more than the price drop, and never when the advice is to wait', () => {
    const withBattery = (expected: number) => reference().map((c) => (c.id === 'batterij' ? { ...c, expected } : c));
    const unclear = { clear: false, contenders: [] };
    expect(bestCard({ cards: withBattery(117 + 299), verdict: unclear })).toBe('dynamisch');
    expect(bestCard({ cards: withBattery(117 + 301), verdict: unclear })).toBe('batterij');
    expect(bestCard({ cards: withBattery(117 + 301), verdict: { clear: false, wait: true, contenders: ['batterij'] } })).toBe('dynamisch');
  });
});

describe('notes and dates', () => {
  const average =
    'We rekenen met het dagritme van 194 huishoudens (juli tot en met oktober 2020) en het gemiddelde verbruik per maand van het CBS (2023). Jouw ritme kan anders zijn.';

  it('says what the average household is based on, unless you use your own file', () => {
    expect(notesText({ pvScaled: false, measured: null, usedEdits: [] })).toEqual([average]);
  });

  it('explains scaled-up panels', () => {
    expect(notesText({ pvScaled: true, measured: null, usedEdits: [] }).join(' ')).toContain('meer zonnepanelen');
  });

  it('lists the user’s own values', () => {
    expect(notesText({ pvScaled: false, measured: null, usedEdits: ['feedInCost', 'roundTrip'] })).toEqual([
      average,
      'Met jouw eigen waarde voor: terugleverkosten en rendement van de batterij.',
    ]);
  });

  it('says when a meter file was used, and that one reading per day is less accurate', () => {
    expect(notesText({ pvScaled: false, measured: 'quarter', usedEdits: [] })).toEqual(['Berekend met de gegevens uit je eigen bestand.']);
    expect(notesText({ pvScaled: false, measured: 'day', usedEdits: [] })).toEqual([
      'Berekend met je eigen bestand. Daarin staat één stand per dag. De uitkomst is daardoor minder nauwkeurig dan met een bestand per kwartier. ' +
        'Hoe je verbruik over de dag is verdeeld, schatten we met het dagritme van 194 huishoudens (juli tot en met oktober 2020).',
    ]);
  });

  it('writes a month in Dutch', () => {
    expect(monthText('2026-11')).toBe('november 2026');
  });
});

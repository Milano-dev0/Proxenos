// SPDX-License-Identifier: AGPL-3.0-or-later
// The result in words. All texts are concept (B1) — laten controleren.
import type { CardId, CardResult, Edits, RunOutput } from '../engine';

const money = new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
const round5 = (n: number) => Math.round(n / 5) * 5 || 0; // `|| 0` turns -0 into 0

/** An amount rounded to €5, without sign: the words around it say whether it is a saving or a cost. */
export const euro = (n: number): string => money.format(Math.abs(round5(n)));

export const CARD_TITLES: Record<CardId, string> = {
  niets: 'Niets doen',
  verschuiven: 'Verbruik verschuiven',
  dynamisch: 'Dynamisch contract',
  batterij: 'Thuisbatterij',
  wachten: 'Een jaar wachten',
};

/** How each option reads inside a sentence ("Advies: … bespaart je …"). */
const IN_SENTENCE: Record<CardId, string> = {
  niets: 'niets doen',
  verschuiven: 'verbruik verschuiven',
  dynamisch: 'een dynamisch contract',
  batterij: 'een thuisbatterij',
  wachten: 'een jaar wachten',
};

export const EDIT_LABELS: Record<keyof Edits, string> = {
  feedInCost: 'terugleverkosten',
  roundTrip: 'rendement van de batterij',
  batteryPrice5: 'prijs van een batterij van 5 kWh',
  batteryPrice10: 'prijs van een batterij van 10 kWh',
  dynamicMarkup: 'opslag bij een dynamisch contract',
  energyTax: 'energiebelasting',
  lifetimeYears: 'levensduur van de batterij',
  batteryPriceDrop: 'prijsdaling van batterijen',
  dynamicFeedInFee: 'terugleverkosten bij een dynamisch contract',
  dynamicFixed: 'vaste kosten van een dynamisch contract',
};

/** "a, b en c" */
const list = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} en ${xs[xs.length - 1]}`);

export function rangeText(c: CardResult): string {
  if (c.excluded) return 'dit heb je al';
  const [pess, expected, opt] = [c.pess, c.expected, c.opt].map(round5);
  if (pess === 0 && opt === 0) return 'verandert niets aan je kosten';
  if (pess >= 0) return `bespaart tussen ${euro(pess)} en ${euro(opt)} per jaar, waarschijnlijk rond ${euro(expected)}`;
  if (opt <= 0) return `kost tussen ${euro(opt)} en ${euro(pess)} per jaar extra, waarschijnlijk rond ${euro(expected)}`;
  const likely = expected < 0 ? 'extra kosten' : 'besparing';
  return `tussen ${euro(pess)} per jaar extra kosten en ${euro(opt)} per jaar besparing, waarschijnlijk rond ${euro(expected)} ${likely}`;
}

export function paybackText(c: CardResult): string | null {
  if (c.paybackYears === undefined) return null;
  return c.paybackYears > 30 ? 'Terugverdientijd: meer dan 30 jaar' : `Terugverdientijd: ongeveer ${Math.round(c.paybackYears)} jaar`;
}

export function verdictText({ cards, verdict }: Pick<RunOutput, 'cards' | 'verdict'>): string {
  if (verdict.clear && verdict.winner === 'niets') {
    return 'Advies: niets veranderen. Geen van de andere opties levert zeker meer op.';
  }
  if (verdict.clear && verdict.winner) {
    const c = cards.find((x) => x.id === verdict.winner)!;
    return `Advies: ${IN_SENTENCE[c.id]} bespaart je naar schatting ${euro(c.expected)} per jaar.`;
  }
  const names = verdict.contenders.map((id) => CARD_TITLES[id].toLowerCase());
  return `Het verschil is te klein om zeker te zijn. Deze opties komen het meest in de buurt: ${list(names)}.`;
}

/** The option "Volgende stap" is about: the clear winner, or else the highest expected saving. */
export function bestCard({ cards, verdict }: Pick<RunOutput, 'cards' | 'verdict'>): CardId {
  if (verdict.clear && verdict.winner) return verdict.winner;
  return cards.filter((c) => !c.excluded).reduce((a, b) => (b.expected > a.expected ? b : a)).id;
}

export function notesText({ pvScaled, usedEdits }: Pick<RunOutput, 'pvScaled' | 'usedEdits'>): string[] {
  const notes: string[] = [];
  if (pvScaled) {
    notes.push(
      'Je levert meer stroom terug dan je panelen volgens ons maken. We rekenen daarom met meer zonnepanelen. ' +
        'Klopt het vermogen (kWp) niet? Pas het dan aan.',
    );
  }
  if (usedEdits.length) notes.push(`Met jouw eigen waarde voor: ${list(usedEdits.map((k) => EDIT_LABELS[k]))}.`);
  return notes;
}

/** '2026-11' -> 'november 2026' */
export function monthText(yyyyMm: string): string {
  const [y, m] = yyyyMm.split('-').map(Number);
  return `${new Date(Date.UTC(y, m - 1, 1)).toLocaleString('nl-NL', { month: 'long', timeZone: 'UTC' })} ${y}`;
}

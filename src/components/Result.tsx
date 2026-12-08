// SPDX-License-Identifier: AGPL-3.0-or-later
// Everything below the verdict: notes, the five option cards, price date, Volgende stap.
// The verdict sentence itself sits in the calculator's live region, directly above this.
import type { CalcResult } from '../app/calc';
import { bestCard, CARD_TITLES, monthText, notesText, paybackText, rangeText } from '../app/format';
import type { CardId } from '../engine';
import { NextStep } from './NextStep';

const ORDER: CardId[] = ['niets', 'verschuiven', 'dynamisch', 'batterij', 'wachten'];
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function Result({ result, children }: { result: CalcResult; children?: React.ReactNode }) {
  const cards = ORDER.map((id) => result.cards.find((c) => c.id === id)!);
  return (
    <div className="mt-4">
      {notesText(result).map((n) => (
        <p key={n} className="mt-2">
          {n}
        </p>
      ))}
      <p className="mt-2 text-muted">prijsdata t/m {monthText(result.pricesThrough)}</p>

      <h2 className="mt-8 text-xl font-bold">Alle opties</h2>
      <ol className="mt-2 grid gap-4">
        {cards.map((c) => (
          <li key={c.id} className="rounded bg-card p-4">
            <h3 className="text-lg font-bold">{CARD_TITLES[c.id]}</h3>
            <p className="mt-1">{capital(rangeText(c))}.</p>
            {!c.excluded && c.id !== 'niets' && (
              <p className="mt-1 text-muted">Beste keuze binnen deze optie: {c.bestLabel}</p>
            )}
            {paybackText(c) && <p className="mt-1">{paybackText(c)}</p>}
            {c.id === 'wachten' && (
              <p className="mt-1">
                Na een jaar heb je je eerste jaarafrekening zonder salderen en weet je beter wat je verbruikt.
              </p>
            )}
          </li>
        ))}
      </ol>
      {children}
      <NextStep best={bestCard(result)} />
    </div>
  );
}

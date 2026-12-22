// SPDX-License-Identifier: AGPL-3.0-or-later
// Everything below the verdict: notes, the five option cards, price date, Volgende stap.
// The verdict sentence itself sits in the calculator's live region, directly above this.
import { Component, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import type { CalcResult } from '../app/calc';
import { bestCard, CARD_TITLES, monthText, notesText, paybackText, rangeText } from '../app/format';
import type { CardId } from '../engine';
import { DayTable } from './DayTable';
import { NextStep } from './NextStep';

const DayChart = lazy(() => import('./DayChart'));
const CHART_ALT = 'Grafiek: je gemiddelde verbruik en zonnestroom per uur. Dezelfde cijfers staan in de tabel eronder.';
const ORDER: CardId[] = ['niets', 'verschuiven', 'dynamisch', 'batterij', 'wachten'];
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Without this, a chart that can't load or draw makes React remove the whole calculator. */
class ChartGuard extends Component<{ onFail: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onFail();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/** Chart plus table; in forced-colours mode the canvas can't follow the system colours, so only the table, open. Same when the chart fails. */
function TypicalDay({ day }: { day: CalcResult['day'] }) {
  const [mode, setMode] = useState<'pending' | 'chart' | 'table'>('pending');
  useEffect(() => setMode(matchMedia('(forced-colors: active)').matches ? 'table' : 'chart'), []);
  return (
    <section aria-labelledby="gemiddelde-dag" className="mt-8">
      <h2 id="gemiddelde-dag" className="text-xl font-bold">
        Een gemiddelde dag
      </h2>
      {mode !== 'table' && (
        <figure className="mt-2">
          {/* the space is kept free while uPlot loads, so nothing below jumps */}
          <div className="min-h-[17rem]">
            {mode === 'chart' && (
              <ChartGuard onFail={() => setMode('table')}>
                <Suspense fallback={null}>
                  <DayChart day={day} label={CHART_ALT} />
                </Suspense>
              </ChartGuard>
            )}
          </div>
          <figcaption className="text-muted">{CHART_ALT}</figcaption>
        </figure>
      )}
      <details open={mode === 'table'} className="mt-2">
        <summary className="min-h-11 cursor-pointer py-2">De cijfers als tabel</summary>
        <DayTable day={day} />
      </details>
    </section>
  );
}

export function Result({ result, children }: { result: CalcResult; children?: ReactNode }) {
  const cards = ORDER.map((id) => result.cards.find((c) => c.id === id)!);
  const root = useRef<HTMLDivElement>(null);

  // Paper can't be unfolded: open the table and the assumptions for printing, also with Ctrl+P, and fold them again after.
  useEffect(() => {
    let opened: HTMLDetailsElement[] = [];
    const unfold = () => {
      const closed = [...root.current!.querySelectorAll<HTMLDetailsElement>('details:not([open])')];
      closed.forEach((d) => (d.open = true));
      opened = [...opened, ...closed];
    };
    const fold = () => {
      opened.forEach((d) => (d.open = false));
      opened = [];
    };
    window.addEventListener('beforeprint', unfold);
    window.addEventListener('afterprint', fold);
    return () => {
      window.removeEventListener('beforeprint', unfold);
      window.removeEventListener('afterprint', fold);
    };
  }, []);

  return (
    <div ref={root} className="mt-4">
      {notesText(result).map((n) => (
        <p key={n} className="mt-2">
          {n}
        </p>
      ))}
      <p className="mt-2 text-muted">prijsdata t/m {monthText(result.pricesThrough)}</p>

      <h2 className="mt-8 text-xl font-bold">Alle opties</h2>
      <ol className="mt-2 grid grid-cols-1 gap-4">
        {cards.map((c) => (
          <li key={c.id} className="rounded bg-card p-4">
            <h3 className="text-lg font-bold">{CARD_TITLES[c.id]}</h3>
            <p className="mt-1">{capital(rangeText(c))}.</p>
            {!c.excluded && c.id !== 'niets' && c.id !== 'wachten' && (
              <p className="mt-1 text-muted">Beste keuze binnen deze optie: {c.bestLabel}</p>
            )}
            {paybackText(c) && <p className="mt-1">{paybackText(c)}</p>}
            {c.id === 'wachten' && (
              <p className="mt-1">
                Na een jaar heb je je eerste jaarafrekening zonder salderen en weet je beter wat je verbruikt.
                Ondertussen kun je wel je verbruik verschuiven of een ander contract kiezen.
              </p>
            )}
          </li>
        ))}
      </ol>
      {typeof print === 'function' && (
        <button type="button" onClick={() => print()} className="mt-4 min-h-11 rounded border-2 border-current px-5 py-3 font-semibold">
          Afdrukken of opslaan als pdf
        </button>
      )}
      <TypicalDay day={result.day} />
      {children}
      <p className="mt-8">
        Wil je overstappen of iets kopen? <a href="/contract">Eerst je contract checken</a>
      </p>
      <NextStep best={bestCard(result)} />
    </div>
  );
}

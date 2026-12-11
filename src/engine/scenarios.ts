// SPDX-License-Identifier: AGPL-3.0-or-later
import type { TaxAssumptions } from './bill';
import { CARD_ORDER, priceYear, simulateYear, type BatterySize, type CardId, type Household, type RunParams } from './options';
import type { Series } from './time';

/** A user edit sets low === high. */
export interface Range {
  low: number;
  high: number;
}

export interface Assumptions {
  spots: [Series, Series, Series]; // three rolling 12-month price periods, €/kWh excl. VAT
  tax: TaxAssumptions;
  feedInCost: Range;
  roundTrip: Range;
  batteryPrice: Record<BatterySize, Range>;
  lifetimeYears: Range;
  batteryPriceDrop: number;
  tieThreshold: number; // €/year
}

export interface CardResult {
  id: CardId;
  pess: number;
  expected: number;
  opt: number;
  bestLabel: string;
  excluded: boolean;
  paybackYears?: number;
}

export interface Verdict {
  clear: boolean;
  winner?: CardId;
  /** The battery saves the most per year, but in some run by no more than its price may drop in a year. */
  wait?: true;
  contenders: CardId[];
}

const mid = (r: Range) => (r.low + r.high) / 2;
const perSize = (f: (s: BatterySize) => number) => ({ 5: f(5), 10: f(10) });

/** 24 grid runs (3 spots x feed-in cost x efficiency x battery cost, low/high), then 3 midpoint runs. */
export function runs(a: Assumptions): RunParams[] {
  const out: RunParams[] = [];
  const base = { tax: a.tax, batteryPriceDrop: a.batteryPriceDrop };
  for (const spot of a.spots) {
    for (const feedInCostPerKwh of [a.feedInCost.low, a.feedInCost.high]) {
      for (const roundTrip of [a.roundTrip.low, a.roundTrip.high]) {
        // cheap corner: low price over a long life; dear corner: high price over a short life
        out.push({
          ...base, spot, feedInCostPerKwh, roundTrip,
          batteryCostPerYear: perSize((s) => a.batteryPrice[s].low / a.lifetimeYears.high),
          batteryPrice: perSize((s) => a.batteryPrice[s].low),
        });
        out.push({
          ...base, spot, feedInCostPerKwh, roundTrip,
          batteryCostPerYear: perSize((s) => a.batteryPrice[s].high / a.lifetimeYears.low),
          batteryPrice: perSize((s) => a.batteryPrice[s].high),
        });
      }
    }
  }
  for (const spot of a.spots) {
    out.push({
      ...base, spot,
      feedInCostPerKwh: mid(a.feedInCost),
      roundTrip: mid(a.roundTrip),
      batteryCostPerYear: perSize((s) => mid(a.batteryPrice[s]) / mid(a.lifetimeYears)),
      batteryPrice: perSize((s) => mid(a.batteryPrice[s])),
    });
  }
  return out;
}

export function evaluate(h: Household, a: Assumptions): { cards: CardResult[]; verdict: Verdict } {
  const years = new Map<string, ReturnType<typeof simulateYear>>();
  const results = runs(a).map((p) => {
    const key = [a.spots.indexOf(p.spot), p.feedInCostPerKwh, p.roundTrip].join();
    const year = years.get(key) ?? simulateYear(h, p);
    years.set(key, year);
    return priceYear(year, p);
  });
  const midpoint = results.slice(-3);

  const cards = CARD_ORDER.map((id): CardResult => {
    const nets = results.map((r) => r.cards[id].best.net);
    // the median midpoint run supplies the expected value and the variant shown
    const median = [...midpoint].sort((x, y) => x.cards[id].best.net - y.cards[id].best.net)[1].cards[id];
    const card: CardResult = {
      id,
      pess: Math.min(...nets),
      expected: median.best.net,
      opt: Math.max(...nets),
      bestLabel: median.best.label,
      excluded: median.excluded,
    };
    const size = median.best.sizeKwh;
    if (id === 'batterij' && size && median.best.gross > 0) {
      card.paybackYears = mid(a.batteryPrice[size]) / median.best.gross;
    }
    return card;
  });

  // A card that changes nothing versus "niets doen" in every run (no flexible appliances, no battery gain)
  // is the same advice, not a competing one.
  const sameAsNiets = (id: CardId) => id !== 'niets' && results.every((r) => r.cards[id].best.net === r.cards.niets.best.net);
  // Waiting a year rules nothing else out (shifting and switching contracts stay possible), so it is no rival
  // of the other cards: it only holds back the battery, below.
  const ids = CARD_ORDER.filter((id) => id !== 'wachten' && !results[0].cards[id].excluded && !sameAsNiets(id));
  const contenders = ids.filter((id) =>
    results.some((r) => {
      const top = Math.max(...ids.map((x) => r.cards[x].best.net));
      return r.cards[id].best.net >= top - a.tieThreshold;
    }),
  );
  const winner = ids.find((x) =>
    results.every((r) => ids.every((y) => y === x || r.cards[x].best.net - r.cards[y].best.net >= a.tieThreshold)),
  );
  // ponytail: a one-off price drop against one year's lead; upgrade: multi-year horizon
  const wait =
    winner === 'batterij' &&
    results.some((r) => {
      const next = Math.max(...ids.filter((id) => id !== 'batterij').map((id) => r.cards[id].best.net));
      return r.cards.batterij.best.net - next <= r.cards.wachten.best.net;
    });
  if (wait) return { cards, verdict: { clear: false, wait, contenders } };
  return { cards, verdict: winner ? { clear: true, winner, contenders } : { clear: false, contenders } };
}

// SPDX-License-Identifier: AGPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import { evaluate, runs } from '../../src/engine/index';
import { CARD_ORDER, runOnce } from '../../src/engine/options';
import { series } from '../../src/engine/time';
import { assumptions, daily, dynamicOffer, h1Household, SPEED_LIMIT_MS } from './households';

// Batteries priced out of reach, so they never win
const noBattery = { batteryPrice: { 5: { low: 1e5, high: 1e5 }, 10: { low: 1e5, high: 1e5 } }, lifetimeYears: { low: 10, high: 10 } };

describe('runs', () => {
  it('makes 24 grid runs plus 3 midpoint runs', () => {
    expect(runs(assumptions()).length).toBe(27);
  });

  it('folds lifetime into the battery cost corners: low = low price / long life, high = high price / short life', () => {
    const r = runs(assumptions());
    expect(r[0].batteryCostPerYear[5]).toBeCloseTo(5000 / 15, 9);
    expect(r[1].batteryCostPerYear[5]).toBeCloseTo(7000 / 10, 9);
  });

  it('a user-edited value collapses its range', () => {
    const r = runs(assumptions({ feedInCost: { low: 0.1, high: 0.1 } }));
    expect(r.length).toBe(27);
    expect(r.every((p) => p.feedInCostPerKwh === 0.1)).toBe(true);
  });
});

describe('evaluate', () => {
  it('is clear when one card beats every other by at least the threshold in every run', () => {
    // verschuiven 121-143/yr vs dynamisch + verschuiven ~84/yr at spot 0.20; batteries priced out
    const { verdict } = evaluate(h1Household(), assumptions(noBattery));
    expect(verdict).toEqual({ clear: true, winner: 'verschuiven', contenders: ['verschuiven'] });
  });

  it('can clearly advise "niets doen": cards identical to it in every run do not count as a tie', () => {
    // no flexible appliances (verschuiven = niets), dear dynamic offer, batteries priced out
    const h = {
      ...h1Household(),
      dynamicOffer: { ...dynamicOffer, markupPerKwh: 0.1 },
      flex: { washesPerWeek: 0, washKwh: 1, dishwasherDaytime: false, dishPerWeek: 0, dishKwh: 1, evKwhPerWeek: 0, evHomeDaytime: false },
    };
    expect(evaluate(h, assumptions(noBattery)).verdict).toEqual({ clear: true, winner: 'niets', contenders: ['niets'] });
  });

  it('calls differences under the threshold a tie: "te klein"', () => {
    const { verdict } = evaluate(h1Household(), assumptions({ ...noBattery, tieThreshold: 100 }));
    expect(verdict.clear).toBe(false);
    expect(verdict.winner).toBeUndefined();
    expect(verdict.contenders).toEqual(expect.arrayContaining(['verschuiven', 'dynamisch']));
  });

  it('expected = the median of the three midpoint runs', () => {
    const a = assumptions({ spots: [series(0.1), series(0.2), series(0.15)] });
    const mid = runs(a)[26]; // midpoint run on the 0.15 spot
    expect(mid.spot[0]).toBe(0.15);
    const expected = runOnce(h1Household(), mid).cards.dynamisch.best.net;
    const card = evaluate(h1Household(), a).cards.find((c) => c.id === 'dynamisch')!;
    expect(card.expected).toBeCloseTo(expected, 9);
    expect(card.pess).toBeLessThanOrEqual(card.expected);
    expect(card.opt).toBeGreaterThanOrEqual(card.expected);
  });

  it('keeps the fixed card order and leaves an excluded card out of the verdict', () => {
    const r = evaluate(h1Household(dynamicOffer), assumptions({ tieThreshold: 1e9 }));
    expect(r.cards.map((c) => c.id)).toEqual(CARD_ORDER);
    expect(r.cards.find((c) => c.id === 'dynamisch')!.excluded).toBe(true);
    expect(r.verdict.contenders).not.toContain('dynamisch');
    // wachten is a one-off amount, not a yearly saving: it never competes
    expect(r.verdict.contenders).toEqual(['niets', 'verschuiven', 'batterij']);
  });

  describe('the battery against waiting a year', () => {
    // a 1,000 euro battery beats every other card by well over the 25 euro threshold in every run
    const cheap = { batteryPrice: { 5: { low: 1000, high: 1000 }, 10: { low: 1000, high: 1000 } } };
    const others = ['niets', 'verschuiven', 'dynamisch'] as const;
    const smallestLead = () =>
      Math.min(
        ...runs(assumptions(cheap)).map((p) => {
          const { cards } = runOnce(h1Household(), p);
          return cards.batterij.best.net - Math.max(...others.map((id) => cards[id].best.net));
        }),
      );
    const verdictAt = (dropEuro: number) => evaluate(h1Household(), assumptions({ ...cheap, batteryPriceDrop: dropEuro / 1000 })).verdict;

    it('advises the battery when its lead is more than the price drop in every run', () => {
      expect(smallestLead()).toBeGreaterThan(25); // control: the threshold alone would advise the battery
      expect(verdictAt(smallestLead() - 1)).toEqual({ clear: true, winner: 'batterij', contenders: ['batterij'] });
    });

    it('advises waiting when the price drop is more than its lead in some run', () => {
      expect(verdictAt(smallestLead() + 1)).toEqual({ clear: false, wait: true, contenders: ['batterij'] });
    });

    it('a price drop changes nothing when another card wins', () => {
      const at = (batteryPriceDrop: number) => evaluate(h1Household(), assumptions({ ...noBattery, batteryPriceDrop })).verdict;
      expect(at(0.5)).toEqual(at(0));
    });
  });

  it('gives a payback time for the battery card', () => {
    const card = evaluate(h1Household(), assumptions()).cards.find((c) => c.id === 'batterij')!;
    expect(card.paybackYears).toBeGreaterThan(0);
  });

  it('runs a full year with varying prices within the Node speed limit (3 s on a 4x throttled phone)', () => {
    const shape = (night: number) => daily((q) => (q < 24 ? night : q >= 72 && q < 88 ? 0.15 : 0.09));
    const a = assumptions({ spots: [shape(0.05), shape(0.02), shape(-0.01)] });
    evaluate(h1Household(dynamicOffer), a); // warm-up (JIT)
    const t = performance.now();
    evaluate(h1Household(), a);
    expect(performance.now() - t).toBeLessThan(SPEED_LIMIT_MS);
  });
});

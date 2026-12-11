// SPDX-License-Identifier: AGPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import { runOnce } from '../../src/engine/options';
import { dynamicOffer, h1Household, params } from './households';

describe('runOnce', () => {
  it('niets is the baseline: net 0', () => {
    expect(runOnce(h1Household(), params()).cards.niets.best.net).toBe(0);
  });

  it('verschuiven on H1 saves 438 kWh x (0.30 + 0.026033) = 142.80', () => {
    expect(runOnce(h1Household(), params()).cards.verschuiven.best.net).toBeCloseTo(142.8, 2);
  });

  it('a household already on dynamic: the dynamisch card is excluded and batteries trade on price', () => {
    const r = runOnce(h1Household(dynamicOffer), params());
    expect(r.cards.dynamisch.excluded).toBe(true);
    expect(r.cards.batterij.best.label).toMatch(/dynamisch/);
  });

  it('battery cost per year lowers the battery net saving', () => {
    const r = runOnce(h1Household(), params({ batteryCostPerYear: { 5: 10000, 10: 10000 } }));
    expect(r.cards.batterij.best.net).toBeLessThan(0);
  });

  it('wachten is the one-off price drop of the best battery, whether or not a battery is the best card', () => {
    const price = { 5: 5000, 10: 5000 };
    const best = runOnce(h1Household(), params({ batteryPrice: price }));
    const dear = runOnce(h1Household(), params({ batteryPrice: price, batteryCostPerYear: { 5: 10000, 10: 10000 } }));
    expect(best.cards.wachten.best.net).toBeCloseTo(0.1 * 5000, 9);
    expect(dear.cards.wachten.best.net).toBeCloseTo(0.1 * 5000, 9);
  });
});

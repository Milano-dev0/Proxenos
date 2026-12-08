// SPDX-License-Identifier: AGPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import { loadRunData, pricesThroughOf, toRunData } from '../../src/app/data';
import { fixtureFiles } from './fixtures';

describe('pricesThroughOf', () => {
  it('names the last month with prices (the end date is exclusive)', () => {
    expect(pricesThroughOf('2027-01-01')).toBe('2026-12');
    expect(pricesThroughOf('2026-12-01')).toBe('2026-11');
  });
});

describe('toRunData', () => {
  const d = toRunData(fixtureFiles());

  it('turns cents per MWh into euros per kWh', () => {
    expect(d.prices[0][0]).toBeCloseTo(0.12345, 10);
  });

  it('turns the profile into fractions that sum to 1', () => {
    expect(d.loadFractions.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 9);
  });

  it('turns Wh per kWp into kWh per kWp', () => {
    expect(d.solarPerKwp.south.reduce((a, b) => a + b, 0)).toBeCloseTo(1000, 0);
  });

  it('passes on the price date and each period with its resolution and filled days', () => {
    expect(d.pricesThrough).toBe('2026-11');
    expect(d.periods[1].resolution).toBe('mixed');
    expect(d.periods[0].filledDays).toEqual(['2026-11-21']);
  });
});

describe('loadRunData', () => {
  it('fails when a file cannot be fetched', async () => {
    await expect(loadRunData(() => Promise.reject(new Error('offline')))).rejects.toThrow();
  });
});

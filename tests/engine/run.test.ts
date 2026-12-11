// SPDX-License-Identifier: AGPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import type { FixedContract } from '../../src/engine/bill';
import type { Orientation } from '../../src/engine/profile';
import { run, type RunData, type RunInput } from '../../src/engine/run';
import { SLOTS, series, type Series } from '../../src/engine/time';
import { daily, dynamicOffer } from './households';

const sunny = daily((q) => (q >= 40 && q < 72 ? 1000 / (32 * 365) : 0)); // 1,000 kWh per kWp per year
const data = (spots: [number, number, number] = [0.1, 0.1, 0.1]): RunData => ({
  prices: spots.map((v) => series(v)) as [Series, Series, Series],
  pricesThrough: '2026-11',
  loadFractions: series(1 / SLOTS),
  solarPerKwp: { south: sunny, eastWest: sunny, east: sunny, west: sunny } as Record<Orientation, Series>,
});
const fixed = (over: Partial<FixedContract> = {}): FixedContract => ({
  kind: 'fixed', normalPerKwh: 0.3, dalPerKwh: 0.25, feedInPerKwh: 0.05, feedInCostPerKwh: 0, fixedPerYear: 0, ...over,
});
const input = (over: Partial<RunInput> = {}): RunInput => ({
  quick: { importNormalKwh: 2000, importDalKwh: 1000, exportKwh: 2000, kWp: 4, orientation: 'south' },
  contract: fixed(),
  dal: 'nacht',
  flex: { washesPerWeek: 3, washKwh: 0.9, dishwasherDaytime: true, dishPerWeek: 5, dishKwh: 1, evKwhPerWeek: 0, evHomeDaytime: false },
  ...over,
});
const card = (r: ReturnType<typeof run>, id: string) => r.cards.find((c) => c.id === id)!;

describe('run', () => {
  it('"één tarief" bills every kWh at the normal rate, whatever the dal rate says', () => {
    const a = run(input({ dal: 'een', contract: fixed({ dalPerKwh: 0.2 }) }), data());
    const b = run(input({ dal: 'een', contract: fixed({ dalPerKwh: 0.3 }) }), data());
    expect(a.cards).toEqual(b.cards);
  });

  it('an edited value replaces both ends of its range and is reported', () => {
    const plain = run(input(), data());
    expect(card(plain, 'dynamisch').pess).not.toBeCloseTo(card(plain, 'dynamisch').opt, 6); // control: feed-in cost varies
    const edited = run(input({ edits: { feedInCost: 0.12, roundTrip: 0.9, batteryPrice5: 4000, batteryPrice10: 7000 } }), data());
    expect(edited.usedEdits).toEqual(expect.arrayContaining(['feedInCost', 'roundTrip', 'batteryPrice5', 'batteryPrice10']));
    expect(card(edited, 'dynamisch').pess).toBeCloseTo(card(edited, 'dynamisch').opt, 6);
  });

  it('leaves the dynamic card out when the current contract is already dynamic', () => {
    expect(card(run(input({ contract: dynamicOffer }), data()), 'dynamisch').excluded).toBe(true);
  });

  it('passes on the price date and the PV-scaled flag', () => {
    const r = run(input({ quick: { importNormalKwh: 2000, importDalKwh: 0, exportKwh: 5000, kWp: 1, orientation: 'south' } }), data());
    expect(r.pricesThrough).toBe('2026-11');
    expect(r.pvScaled).toBe(true);
  });

  it('gives a typical day: the yearly average load and PV in kW per quarter-hour', () => {
    const r = run(input(), data());
    expect(r.day.load).toHaveLength(96);
    expect(r.day.pv).toHaveLength(96);
    expect((r.day.load[0] * 96) / 4 * 365).toBeCloseTo(3000 + 4000 - 2000, 6); // gross use, flat profile
  });

  it('accepts the battery lifetime as an edit', () => {
    const plain = run(input(), data());
    const edited = run(input({ edits: { lifetimeYears: 12 } }), data());
    expect(edited.usedEdits).toContain('lifetimeYears');
    expect(card(edited, 'batterij').pess).not.toBeCloseTo(card(plain, 'batterij').pess, 6);
  });

  it('uses the own values for a dynamic contract when that is the current contract', () => {
    const plain = run(input({ contract: dynamicOffer }), data());
    const markup = run(input({ contract: dynamicOffer, edits: { dynamicMarkup: 0.1 } }), data());
    const fee = run(input({ contract: dynamicOffer, edits: { dynamicFeedInFee: 0.1 } }), data());
    expect(card(markup, 'batterij').opt).toBeGreaterThan(card(plain, 'batterij').opt + 1);
    expect(card(fee, 'batterij').opt).toBeGreaterThan(card(plain, 'batterij').opt + 1);
  });

  it('does not report own fixed costs for a current dynamic contract: they are the same for every option', () => {
    expect(run(input({ contract: dynamicOffer, edits: { dynamicFixed: 10 } }), data()).usedEdits).not.toContain('dynamicFixed');
    expect(run(input({ edits: { dynamicFixed: 10 } }), data()).usedEdits).toContain('dynamicFixed');
  });

  it('does not report a feed-in cost edit for a dynamic contract, where it changes nothing', () => {
    const r = run(input({ contract: dynamicOffer, edits: { feedInCost: 0.12 } }), data());
    expect(r.usedEdits).not.toContain('feedInCost');
  });
});

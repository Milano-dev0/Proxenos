// SPDX-License-Identifier: AGPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import { oldDates } from '../../scripts/lib/dates';

const at = (iso: string) => new Date(`${iso}T06:00:00Z`);
const source = (checkedOn: string) => ({ a: { value: 1, sourceUrl: 'https://x.nl', checkedOn } });

describe('oldDates', () => {
  it('names a source that was checked more than a year ago, wherever it sits', () => {
    expect(oldDates(at('2027-12-08'), { tariffs: source('2026-12-08') }, '2027-12-01')).toEqual([]);
    expect(oldDates(at('2027-12-10'), { tariffs: source('2026-12-08') }, '2027-12-01')).toEqual(['tariffs.a: gecontroleerd op 2026-12-08']);
    expect(oldDates(at('2027-12-10'), { contract: [{ sources: [{ url: 'https://x.nl', checkedOn: '2026-01-01' }] }] }, '2027-12-01')).toHaveLength(1);
    expect(oldDates(at('2027-12-10'), { partners: [{ name: 'x', termsCheckedOn: '2026-01-01' }] }, '2027-12-01')).toHaveLength(1);
  });

  it('names prices that a monthly refresh should have replaced', () => {
    expect(oldDates(at('2027-01-05'), {}, '2027-01-01')).toEqual([]);
    expect(oldDates(at('2027-02-01'), {}, '2027-01-01')).toEqual([]); // the day before the next refresh
    expect(oldDates(at('2027-02-12'), {}, '2027-01-01')).toEqual(['stroomprijzen: lopen maar tot 2027-01-01']);
  });
});

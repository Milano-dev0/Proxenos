// SPDX-License-Identifier: AGPL-3.0-or-later
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { addChange, changes, PRICES, shownChanges } from '../../src/app/changelog';

const text = readFileSync('CHANGELOG-assumptions.md', 'utf8');
const row = (date: string, old = 'nov 2025 t/m okt 2026', now = 'dec 2025 t/m nov 2026') => ({ date, label: PRICES, old, now, source: 'https://www.energy-charts.info/' });

describe('the list of changed assumptions', () => {
  it('puts a new row on top, where the page and the tests read it back', () => {
    const after = addChange(text, row('2099-01-02'));
    expect(changes(after)[0]).toEqual(row('2099-01-02'));
    expect(changes(after).slice(1)).toEqual(changes(text));
    expect(addChange(text.replace(/\r?\n/g, '\r\n'), row('2099-01-02')).match(/[^\r]\n/)).toBeNull(); // keeps Windows line ends
  });

  it('shows what changed, but of the monthly price lines only the newest', () => {
    const after = addChange(addChange(text, row('2099-01-02')), row('2099-02-02'));
    const shown = shownChanges(after);
    expect(shown.filter((c) => c.label === PRICES).map((c) => c.date)).toEqual(['2099-02-02']);
    expect(shown.map((c) => c.label)).toContain('Verbruiksprofiel');
    expect(shown.every((c) => c.old !== '–')).toBe(true);
  });
});

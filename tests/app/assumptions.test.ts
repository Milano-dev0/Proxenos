// SPDX-License-Identifier: AGPL-3.0-or-later
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FIXED, ITEMS, OTHER } from '../../src/app/assumptions';
import { changes, PRICES } from '../../src/app/changelog';
import * as T from '../../src/config/tariffs-2027';

const rows = [...ITEMS, ...FIXED, ...OTHER];
const plain = (s: string) => s.replaceAll('\u00a0', ' ');
const log = changes(readFileSync('CHANGELOG-assumptions.md', 'utf8'));

/** Not a value a visitor needs on /open, each with the reason. */
const NOT_LISTED: unknown[] = [
  T.PLAUSIBILITY.selfUseNoStorage, // only checks the model in a test
  T.PLAUSIBILITY.selfUseWithStorage, // same
  T.HOLIDAYS_2027, // the public holidays themselves, not an assumption
];

function sourced(x: unknown): unknown[] {
  if (typeof x !== 'object' || x === null) return [];
  return 'sourceUrl' in x && 'value' in x ? [x] : Object.values(x).flatMap(sourced);
}

describe('the assumptions on /open', () => {
  it('leave out no value with a source', () => {
    const shown = new Set<unknown>(rows.map((r) => r.source));
    expect(sourced({ ...T }).filter((s) => !shown.has(s) && !NOT_LISTED.includes(s))).toEqual([]);
  });

  it('each have their own name', () => expect(new Set(rows.map((r) => r.label)).size).toBe(rows.length));
});

describe('CHANGELOG-assumptions.md', () => {
  it('has the current value of every assumption on top: a changed tariff needs a line here', () => {
    const newest = rows.map((r) => [r.label, log.find((c) => c.label === r.label)?.now]);
    expect(newest).toEqual(rows.map((r) => [r.label, plain(r.now)]));
  });

  it('knows every name in it', () => {
    const known = [...rows.map((r) => r.label), 'Verbruiksprofiel', PRICES];
    expect(log.map((c) => c.label).filter((l) => !known.includes(l))).toEqual([]);
  });

  it('is newest first, with a date and a source on every line', () => {
    expect(log.map((c) => c.date)).toEqual(log.map((c) => c.date).sort().reverse());
    for (const c of log) {
      expect(c.date, c.label).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(c.source, c.label).toMatch(/^https:\/\/|^eigen keuze$/);
    }
  });

  it('links each old value to the one before it', () => {
    for (const [i, c] of log.entries()) {
      const before = log.slice(i + 1).find((x) => x.label === c.label);
      if (before) expect(c.old, c.label).toBe(before.now);
    }
  });
});

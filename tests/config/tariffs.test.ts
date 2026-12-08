// SPDX-License-Identifier: AGPL-3.0-or-later
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as T from '../../src/config/tariffs-2027';

type Node = Record<string, unknown>;
const isSourced = (x: unknown): x is Node => typeof x === 'object' && x !== null && 'value' in x && 'sourceUrl' in x;

/** Every { value, sourceUrl, checkedOn } object anywhere in the module, with its path. */
function sourced(x: unknown, path = ''): [string, Node][] {
  if (isSourced(x)) return [[path, x]];
  if (typeof x !== 'object' || x === null) return [];
  return Object.entries(x).flatMap(([k, v]) => sourced(v, path ? `${path}.${k}` : k));
}
const all = sourced(T);
const today = new Date().toISOString().slice(0, 10);

describe('tariffs-2027', () => {
  it('has sourced values', () => expect(all.length).toBeGreaterThan(15));

  it('every Sourced value has an https sourceUrl (or /open) and a checkedOn date not in the future', () => {
    for (const [path, s] of all) {
      expect(s.sourceUrl, path).toMatch(/^(https:\/\/|\/open)/);
      expect(s.checkedOn, path).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect((s.checkedOn as string) <= today, path).toBe(true);
    }
  });

  it('verify flags and TODO comments match', () => {
    const flagged = all.filter(([, s]) => s.verify === true).length;
    const todos = (readFileSync('src/config/tariffs-2027.ts', 'utf8').match(/\/\/ TODO: verify/g) ?? []).length;
    expect(todos).toBe(flagged);
  });

  it('ranges are ordered and plausible', () => {
    for (const [path, s] of all) {
      const v = s.value as { low?: number; high?: number };
      if (typeof v === 'object' && v && 'low' in v) expect(v.low! <= v.high!, path).toBe(true);
    }
    expect(T.BATTERY.roundTrip.value.low).toBeGreaterThanOrEqual(0.7);
    expect(T.BATTERY.roundTrip.value.high).toBeLessThanOrEqual(1);
    expect(T.BATTERY.sizes[5].powerKw.value).toBeGreaterThan(0);
    expect(T.BATTERY.sizes[10].powerKw.value).toBeGreaterThan(0);
  });

  it('HOLIDAYS_2027 are real dates', () => {
    for (const [m, d] of T.HOLIDAYS_2027.value) {
      const date = new Date(Date.UTC(2027, m - 1, d));
      expect(date.getUTCMonth() + 1).toBe(m);
      expect(date.getUTCDate()).toBe(d);
    }
  });

  it('every grid operator uses a known dal preset', () => {
    for (const op of T.GRID_OPERATORS) expect(Object.keys(T.DAL_PRESETS)).toContain(op.dal);
  });
});

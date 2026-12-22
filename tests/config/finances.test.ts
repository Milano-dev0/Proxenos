// SPDX-License-Identifier: AGPL-3.0-or-later
import { expect, it } from 'vitest';
import finances from '../../src/content/finances.json';

it('the open books hold real months, sources and amounts', () => {
  const today = new Date().toISOString().slice(0, 10);
  expect(finances.updated).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  expect(finances.updated <= today).toBe(true);
  for (const e of finances.entries) {
    expect(e.month).toMatch(/^\d{4}-(0[1-9]|1[0-2])$/);
    expect(e.month <= finances.updated.slice(0, 7)).toBe(true);
    expect(['inkomsten', 'kosten']).toContain(e.type);
    expect(e.source.trim()).not.toBe('');
    expect(e.amount).toBeGreaterThanOrEqual(0);
  }
  expect(finances.entries.map((e) => e.month)).toEqual(finances.entries.map((e) => e.month).sort());
});

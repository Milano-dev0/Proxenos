// SPDX-License-Identifier: AGPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import { CONTRACT_POINTS } from '../../src/config/contract';

describe('Check je contract', () => {
  it('has the five points, each with text and a dated https source', () => {
    expect(CONTRACT_POINTS.map((p) => p.id)).toEqual(['salderen', 'soort', 'terugleveren', 'voorwaarden', 'overstappen']);
    for (const p of CONTRACT_POINTS) {
      expect(p.text.length, p.id).toBeGreaterThan(0);
      expect(p.sources.length, p.id).toBeGreaterThan(0);
      for (const s of p.sources) {
        expect(s.url, p.id).toMatch(/^https:\/\//);
        expect(s.checkedOn, p.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      }
    }
  });

  it('never promises that a contract which mentions salderen gives a right to it', () => {
    const text = CONTRACT_POINTS.find((p) => p.id === 'salderen')!.text.join(' ');
    expect(text).toContain('geen zekerheid');
    expect(text).toContain('energiebelasting en btw');
  });

  it('names every cost of switching that ACM names', () => {
    const text = CONTRACT_POINTS.find((p) => p.id === 'overstappen')!.text.join(' ');
    for (const part of ['opzegvergoeding', 'welkomstbonus', '6 maanden', 'stroom en gas']) expect(text).toContain(part);
  });
});

// SPDX-License-Identifier: AGPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import { parseProfileCsv, toFractions } from '../../scripts/lib/load-profile';
import { SLOTS } from '../../src/engine/time';

const Q = 900_000;
const pad = (n: number) => String(n).padStart(2, '0');
/** CET label (UTC+1 all year), as the Het Normo file writes it. */
const cet = (utcMs: number) => {
  const d = new Date(utcMs + 3_600_000);
  return `${pad(d.getUTCDate())}-${pad(d.getUTCMonth() + 1)}-${d.getUTCFullYear()} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
};

/** The real layout: 8 header lines, then one row per quarter-hour; column 1 is the CET end of the quarter. */
function syntheticCsv(): string {
  const lines = [
    'KEY;;Versienr;1.00_E1A_AMI_A;1.00_E1A_AZI_A',
    ';;Toepassingsjaar;2027;2027',
    ';;Categoriecode;E1A;E1A',
    ';;Type;AMI;AZI',
    ';;Richting;A;A',
    ';;Extra;x;x',
    'CET;CEST',
    ';van;tot',
  ];
  const start = Date.UTC(2026, 11, 31, 23, 0);
  for (let k = 0; k < SLOTS; k++) {
    const end = start + (k + 1) * Q;
    lines.push(`${cet(end)};x;x;0.00000000;${(1 / SLOTS).toFixed(10)}`);
  }
  return lines.join('\r\n');
}

describe('Het Normo profile', () => {
  const csv = syntheticCsv();

  it('reads the named column as quarter-hours starting at local midnight on 1 January', () => {
    const pts = parseProfileCsv(csv, 'E1A_AZI_A');
    expect(pts).toHaveLength(SLOTS);
    expect(pts[0].utcMs).toBe(Date.UTC(2026, 11, 31, 23, 0));
    expect(pts.slice(1).every((p, i) => p.utcMs - pts[i].utcMs === Q)).toBe(true);
    expect(pts[0].value).toBeCloseTo(1 / SLOTS, 9); // not the decoy column of zeros (the CSV has 10 decimals)
  });

  it('turns the profile into 35,040 integer fractions summing to exactly 1e9', () => {
    const f = toFractions(parseProfileCsv(csv, 'E1A_AZI_A'));
    expect(f).toHaveLength(SLOTS);
    expect(f.every(Number.isInteger)).toBe(true);
    expect(f.reduce((a, b) => a + b, 0)).toBe(1e9);
  });

  it('names an unknown column', () => {
    expect(() => parseProfileCsv(csv, 'E9Z_AZI_A')).toThrow('column E9Z_AZI_A not found');
  });
});

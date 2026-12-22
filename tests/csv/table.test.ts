// SPDX-License-Identifier: AGPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import { decimalComma, detect, parseStamp, readTable, toNumber } from '../../src/csv/table';
import { makeCsv, P1_HEADER } from './make';

const two = (header: string, a = '2026-01-01 00:00', b = '2026-01-01 00:15') => {
  const cells = ',1'.repeat(header.split(',').length - 1);
  return `${header}\n${a}${cells}\n${b}${cells}\n`;
};
const detected = (text: string) => detect(readTable(text)!);

describe('detect: the known HomeWizard layouts', () => {
  const p1 = { time: 0, imp: [1, 2], exp: [3, 4] };

  it('P1, per 15 minutes and per day', () => {
    expect(detected(makeCsv({ from: '2026-01-01', days: 1, stepMin: 15 }))).toEqual({ format: 'p1', columns: p1 });
    expect(detected(makeCsv({ from: '2026-01-01', days: 3, stepMin: 1440 }))).toEqual({ format: 'p1', columns: p1 });
  });

  it('P1 with three phases: the wattage columns are not energy', () => {
    expect(detected(two(`${P1_HEADER},L1 max W,L2 max W,L3 max W`))).toEqual({ format: 'p1', columns: p1 });
  });

  it('a kWh meter measures one device, so it is not taken for the house', () => {
    const columns = { time: 0, imp: [1], exp: [2] };
    expect(detected(two('time,Import kWh,Export kWh'))).toEqual({ format: 'kwh-meter', columns });
    expect(detected(two('time,Import kWh,Export kWh,L1 max W,L2 max W,L3 max W'))).toEqual({ format: 'kwh-meter', columns });
  });

  it('gas and water', () => {
    expect(detected(two('time,Total gas used')).format).toBe('gas-water');
    expect(detected(two('time,Total water used')).format).toBe('gas-water');
  });

  it('proposes columns for a layout it does not know', () => {
    const t = readTable('Datum;Levering;Teruglevering\n1-1-2026 00:00;1;2\n1-1-2026 01:00;1;2')!;
    expect(detect(t)).toEqual({ format: 'unknown', columns: { time: 0, imp: [1], exp: [2] } });
  });

  it('proposes only the total when the file has one next to the tariffs', () => {
    expect(detected(two('time,Verbruik totaal,Verbruik normaal,Verbruik dal,Teruglevering')).columns).toEqual({ time: 0, imp: [1], exp: [4] });
  });

  it('proposes nothing it cannot recognise', () => {
    expect(detect(readTable('a;b;c\nx;1-1-2026 00:00;2\ny;1-1-2026 01:00;2')!)).toEqual({ format: 'unknown', columns: { time: 1, imp: [], exp: [] } });
  });
});

describe('readTable', () => {
  it('splits on ; before looking at decimal commas', () => {
    expect(readTable('time;a;b\n2026-01-01 00:00;0,125;0,333\n2026-01-01 00:15;0,2;0,1')!.rows[0]).toEqual(['2026-01-01 00:00', '0,125', '0,333']);
  });

  it('skips lines above the header, and empty lines', () => {
    const t = readTable('\uFEFFExport van mijn meter\r\n\r\nDatum\tLevering\tTeruglevering\r\n1-1-2026 00:00\t1\t2\r\n\r\n1-1-2026 01:00\t1\t2\r\n')!;
    expect(t.header).toEqual(['Datum', 'Levering', 'Teruglevering']);
    expect(t.rows).toHaveLength(2);
  });

  it('is not misled by dates above the header', () => {
    const t = readTable('Export gemaakt op;22-12-2026\nPeriode vanaf;1-1-2026\nDatum;Levering;Teruglevering\n1-1-2026 00:00;1;2\n1-1-2026 01:00;1;2\n1-1-2026 02:00;1;2')!;
    expect(t.header).toEqual(['Datum', 'Levering', 'Teruglevering']);
    expect(t.rows).toHaveLength(3);
  });

  it('joins a date column and a time column', () => {
    const t = readTable('Datum;Tijd;Verbruik\n1-1-2026;00:00;1\n1-1-2026;00:15;2\n1-1-2026;00:30;2')!;
    expect(t.rows.map((r) => r[0])).toEqual(['1-1-2026 00:00', '1-1-2026 00:15', '1-1-2026 00:30']);
    expect(detect(t).columns).toEqual({ time: 0, imp: [2], exp: [] });
  });

  it('names the columns when there is no header', () => {
    expect(readTable('2026-01-01 00:00,1,2\n2026-01-01 00:15,1,2')!.header).toEqual(['Kolom 1', 'Kolom 2', 'Kolom 3']);
  });

  it('reads quoted cells', () => {
    expect(readTable('"time","a, b"\n"2026-01-01 00:00","0,1"\n"2026-01-01 00:15","0,2"')!.rows[1]).toEqual(['2026-01-01 00:15', '0,2']);
  });

  it('gives null when there are no two rows with a time', () => {
    expect(readTable('')).toBeNull();
    expect(readTable('hallo')).toBeNull();
    expect(readTable('time,a\n2026-01-01 00:00,1')).toBeNull();
  });
});

describe('numbers', () => {
  it.each([
    ['8350.274', 8350.274], // three decimals, not a thousands separator
    ['8.350,274', 8350.274],
    ['1,234.5', 1234.5],
    ['0,125', 0.125],
    ['-0,5', -0.5],
    ['12', 12],
  ])('%s', (cell, value) => {
    expect(toNumber(cell, decimalComma([cell]))).toBe(value);
  });

  it('one cell with a comma decides for the whole file', () => {
    expect(decimalComma(['12', '', '0,125'])).toBe(true);
    expect(decimalComma(['12', '0.125'])).toBe(false);
  });

  it.each(['', ' ', 'null', 'n/a', '1 kWh x'])('"%s" is not a number', (cell) => {
    expect(toNumber(cell, false)).toBeNaN();
  });
});

describe('parseStamp', () => {
  it.each([
    ['2026-07-01', { y: 2026, m: 7, d: 1, min: 0, offsetMin: null }],
    ['2026-07-01 00:15', { y: 2026, m: 7, d: 1, min: 15, offsetMin: null }],
    ['2026/07/01 00:15', { y: 2026, m: 7, d: 1, min: 15, offsetMin: null }],
    ['2026-07-01 24:00', { y: 2026, m: 7, d: 1, min: 1440, offsetMin: null }], // the end of the day
    ['31-12-2025 23:45', { y: 2025, m: 12, d: 31, min: 1425, offsetMin: null }],
    ['1/2/2026 9:30:00', { y: 2026, m: 2, d: 1, min: 570, offsetMin: null }],
    ['2026-07-01T00:15:00+02:00', { y: 2026, m: 7, d: 1, min: 15, offsetMin: 120 }],
    ['2026-07-01T00:15:00.000Z', { y: 2026, m: 7, d: 1, min: 15, offsetMin: 0 }],
  ])('%s', (cell, stamp) => {
    expect(parseStamp(cell)).toEqual(stamp);
  });

  it.each(['2026-02-30', '2026-13-01', '1-1-2026 24:15', '12.5', 'time', ''])('"%s" is not a time', (cell) => {
    expect(parseStamp(cell)).toBeNull();
  });
});

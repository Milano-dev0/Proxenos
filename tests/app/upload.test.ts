// SPDX-License-Identifier: AGPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import { applyColumns, readFile, readText, usageText, type Upload } from '../../src/app/upload';
import { makeCsv } from '../csv/make';

const year = makeCsv({ from: '2025-12-01', days: 365, stepMin: 15 });
const rename = (header: string) => year.replace(/^.*\n/, `${header}\n`);
const ok = (u: Upload) => {
  if (u.state !== 'ok') throw new Error(JSON.stringify({ ...u, table: undefined }));
  return u.usage;
};
const map = (u: Upload) => {
  if (u.state !== 'map') throw new Error(`expected map, got ${u.state}`);
  return u;
};

describe('readText', () => {
  it('reads a P1 file without questions', async () => {
    const u = await readText(year, 'p1.csv');
    expect(u.name).toBe('p1.csv');
    expect(ok(u).importKwh).toBeCloseTo(3504, 0);
  });

  it('asks about a kWh meter file, because that measures one device', async () => {
    const u = map(await readText('time,Import kWh,Export kWh\n2026-01-01 00:00,1,2\n2026-01-01 00:15,1,2', 'x'));
    expect(u.warning).toBe('kwh-meter');
  });

  it('shows the column choice for an unknown layout, with a proposal, and reads it with the right columns', async () => {
    const u = map(await readText(rename('moment,a,b,c,d'), 'x'));
    expect(u.warning).toBeNull();
    expect(u.columns).toEqual({ time: 0, imp: [], exp: [] });
    expect(ok(await applyColumns(u, { time: 0, imp: [1, 2], exp: [3, 4] })).exportKwh).toBeCloseTo(1752, 0);
    expect(map(await applyColumns(u, { time: 0, imp: [], exp: [4] })).warning).toBe('no-numbers');
    expect(map(await applyColumns(u, { time: 2, imp: [1], exp: [] })).warning).toBe('no-time');
  });

  it('asks for the columns when a P1 file gives impossible totals', async () => {
    const u = map(await readText(makeCsv({ from: '2025-12-01', days: 365, stepMin: 1440, imp: () => 0 }), 'x'));
    expect(u.warning).toBe('implausible');
  });

  it('says so when other columns cannot help', async () => {
    expect(await readText('time,Total gas used\n2026-01-01 00:00,1\n2026-01-01 00:15,2', 'x')).toMatchObject({ state: 'error', problem: 'gas-water' });
    expect(await readText('hallo', 'x')).toMatchObject({ state: 'error', problem: 'empty' });
    expect(await readText(makeCsv({ from: '2026-01-01', days: 60, stepMin: 1440 }), 'x')).toMatchObject({ state: 'error', problem: 'too-short' });
  });
});

describe('readFile', () => {
  it('reads a file', async () => {
    expect((await readFile(new File([year], 'mijn meter.csv'))).name).toBe('mijn meter.csv');
  });

  it('refuses a file over 20 MB without reading it', async () => {
    const file = { name: 'x', size: 20 * 1024 * 1024 + 1, text: () => Promise.reject(new Error('read')) } as unknown as File;
    expect(await readFile(file)).toMatchObject({ state: 'error', problem: 'too-big' });
  });

  it('recognises an Excel file', async () => {
    expect(await readFile(new File(['PK\u0003\u0004rest'], 'x.xlsx'))).toMatchObject({ state: 'error', problem: 'excel' });
  });
});

describe('usageText', () => {
  const usage = { from: '2025-12-01', to: '2026-11-30', importKwh: 3504.2, exportKwh: 1751.9, gapDays: 0 } as Parameters<typeof usageText>[0];
  const text =
    'Gelezen: 1 december 2025 tot en met 30 november 2026. Van het net: 3.504 kWh. Teruggeleverd: 1.752 kWh.' +
    ' Klopt dit niet? Kies dan een ander bestand of vul je jaarafrekening in.';

  it('gives the period and the totals to check', () => {
    expect(usageText(usage)).toBe(text);
  });

  it('says how many days were estimated', () => {
    expect(usageText({ ...usage, gapDays: 3 })).toBe(`${text} Er misten 3 dagen. Die hebben we geschat.`);
    expect(usageText({ ...usage, gapDays: 1 })).toBe(`${text} Er miste 1 dag. Die hebben we geschat.`);
  });
});

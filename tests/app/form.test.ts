// SPDX-License-Identifier: AGPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import { defaultForm, parseDecimal, validate, type FormState } from '../../src/app/form';
import { DYNAMIC_DEFAULT } from '../../src/config/tariffs-2027';

const reference = (over: Partial<FormState> = {}): FormState => ({
  ...defaultForm(),
  importNormal: '2000',
  importDal: '1000',
  exportKwh: '2000',
  kWp: '4',
  ...over,
});
const errorsOf = (f: FormState) => {
  const r = validate(f);
  if (r.ok) throw new Error('expected errors');
  return r.errors;
};
const inputOf = (f: FormState) => {
  const r = validate(f);
  if (!r.ok) throw new Error(`expected ok, got ${JSON.stringify(r.errors)}`);
  return r.input;
};

describe('with a meter file', () => {
  const measured = { resolution: 'quarter' as const, imp: new Float64Array(1), exp: new Float64Array(1), firstLocalDate: '2025-12-01' };
  const usage = { measured, importKwh: 3504, exportKwh: 1752, from: '2025-12-01', to: '2026-11-30', gapDays: 0 };
  const file: FormState = { ...defaultForm(), source: 'bestand', kWp: '4' };

  it('asks for the file when there is none', () => {
    expect(errorsOf(file)).toEqual({ csvFile: 'Kies eerst het bestand van je slimme meter, of vul je jaarafrekening in.' });
  });

  it('uses the file, and does not ask for the yearly figures', () => {
    const r = validate(file, usage);
    expect(r.ok && r.input.measured).toBe(measured);
    expect(r.ok && r.input.quick).toEqual({ importNormalKwh: 3504, importDalKwh: 0, exportKwh: 1752, kWp: 4, orientation: 'south' });
  });

  it('ignores a file read earlier when the yearly figures are chosen', () => {
    const r = validate(reference(), usage);
    expect(r.ok && 'measured' in r.input).toBe(false);
    expect(r.ok && r.input.quick.importNormalKwh).toBe(2000);
  });
});

describe('parseDecimal', () => {
  it('reads whole numbers and a decimal comma, ignoring spaces', () => {
    expect(parseDecimal('3500')).toBe(3500);
    expect(parseDecimal(' 4,5 ')).toBe(4.5);
  });

  it('reads a decimal point', () => {
    expect(parseDecimal('0.27')).toBe(0.27);
  });

  it('reads a point followed by groups of three digits as a thousands separator', () => {
    expect(parseDecimal('3.500')).toBe(3500);
    expect(parseDecimal('1.234,56')).toBe(1234.56);
  });

  it('reads a point after a zero as a decimal point, also before three digits', () => {
    expect(parseDecimal('0.015')).toBe(0.015);
    expect(parseDecimal('0.270')).toBe(0.27);
  });

  it('ignores a euro sign', () => {
    expect(parseDecimal('€ 0,27')).toBe(0.27);
  });

  it('gives null for empty or unreadable input', () => {
    expect(parseDecimal('')).toBeNull();
    expect(parseDecimal('abc')).toBeNull();
    expect(parseDecimal('1,2,3')).toBeNull();
  });
});

describe('validate', () => {
  it('accepts the reference household', () => {
    const input = inputOf(reference());
    expect(input.quick).toEqual({ importNormalKwh: 2000, importDalKwh: 1000, exportKwh: 2000, kWp: 4, orientation: 'south' });
    expect(input.contract).toMatchObject({ kind: 'fixed', normalPerKwh: 0.27, dalPerKwh: 0.25, feedInPerKwh: 0.06, fixedPerYear: 90 });
  });

  it('asks for a missing consumption figure', () => {
    expect(errorsOf(reference({ importNormal: '' })).importNormal).toContain('Vul');
  });

  it('catches a price typed in cents', () => {
    const e = errorsOf(reference({ normalPerKwh: '27' })).normalPerKwh!;
    expect(e).toContain('euro');
    expect(e).toContain('0,27');
  });

  it('rejects a negative panel power', () => {
    expect(errorsOf(reference({ kWp: '-1' })).kWp).toBeTruthy();
  });

  it('works out kWp from the number of panels and watt-peak per panel', () => {
    expect(inputOf(reference({ kWp: '', panels: '12', wpPerPanel: '400' })).quick.kWp).toBeCloseTo(4.8, 10);
  });

  it('rejects an EV that uses more than the whole household', () => {
    expect(errorsOf(reference({ evKwhPerWeek: '200' })).evKwhPerWeek).toBeTruthy();
  });

  it('maps "één tarief" and does not require off-peak use', () => {
    const input = inputOf(reference({ dalMode: 'een', importDal: '' }));
    expect(input.dal).toBe('een');
    expect(input.quick.importDalKwh).toBe(0);
  });

  it('leaves out an off-peak use filled in before choosing "één tarief": that field is hidden', () => {
    expect(inputOf(reference({ dalMode: 'een', importDal: '1000' })).quick.importDalKwh).toBe(0);
    expect(inputOf(reference({ dalMode: 'een', importDal: 'abc' })).quick.importDalKwh).toBe(0);
  });

  it("maps a grid operator to its off-peak preset", () => {
    expect(inputOf(reference({ dalMode: 'enexis' })).dal).toBe('avond');
  });

  it('maps own off-peak times', () => {
    const input = inputOf(reference({ dalMode: 'eigen', dalStart: '22:00', dalEnd: '06:30', dalWeekends: true, dalHolidays: false }));
    expect(input.dal).toEqual({ startMin: 1320, endMin: 390, weekends: true, holidays: [] });
  });

  it('rejects own times that are not on a quarter-hour', () => {
    expect(errorsOf(reference({ dalMode: 'eigen', dalStart: '22:10' })).dalStart).toBeTruthy();
  });

  it('uses the typical dynamic contract when the current contract is dynamic', () => {
    expect(inputOf(reference({ contractKind: 'dynamisch' })).contract).toEqual({
      kind: 'dynamic',
      markupPerKwh: DYNAMIC_DEFAULT.markupPerKwh.value,
      feedInFeePerKwh: DYNAMIC_DEFAULT.feedInFeePerKwh.value,
      fixedPerYear: DYNAMIC_DEFAULT.fixedPerYear.value,
    });
  });

  it('reads percentages for efficiency and euro amounts with thousands separators', () => {
    const input = inputOf(reference({ edits: { roundTrip: '90', batteryPrice5: '4.000' } }));
    expect(input.edits).toEqual({ roundTrip: 0.9, batteryPrice5: 4000 });
  });

  it('rejects an efficiency above 100%', () => {
    expect(errorsOf(reference({ edits: { roundTrip: '150' } }))['edits.roundTrip']).toBeTruthy();
  });

  it('keeps every number in range', () => {
    expect(errorsOf(reference({ importNormal: '100001' })).importNormal).toBeTruthy();
    expect(errorsOf(reference({ kWp: '51' })).kWp).toBeTruthy();
    expect(errorsOf(reference({ fixedPerYear: '2001' })).fixedPerYear).toBeTruthy();
    expect(errorsOf(reference({ washesPerWeek: '22' })).washesPerWeek).toBeTruthy();
    expect(errorsOf(reference({ evKwhPerWeek: '501' })).evKwhPerWeek).toBeTruthy();
  });
});

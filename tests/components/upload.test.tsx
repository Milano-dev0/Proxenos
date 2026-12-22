// SPDX-License-Identifier: AGPL-3.0-or-later
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { defaultForm, type FieldErrors, type FormState } from '../../src/app/form';
import { PROBLEM_TEXT, usageText, type Upload } from '../../src/app/upload';
import { QuickForm } from '../../src/components/QuickForm';

const render = (source: FormState['source'], upload: Upload | null = null, errors: FieldErrors = {}) =>
  renderToStaticMarkup(
    <QuickForm form={{ ...defaultForm(), source }} errors={errors} onChange={() => {}} upload={upload} onUpload={() => {}} onSubmit={() => {}} busy={false} />,
  );
const fileInput = (html: string) => /<input[^>]*id="csvFile"[^>]*>/.exec(html)![0];
/** The text of every element the file input's aria-describedby points to. */
const described = (html: string) =>
  /aria-describedby="([^"]+)"/.exec(fileInput(html))![1].split(' ').map((id) => new RegExp(`id="${id}"[^>]*>(.*?)</p>`, 's').exec(html)?.[1] ?? `missing: ${id}`).join(' ');

describe('the choice between the bill and a meter file', () => {
  it('starts with the bill', () => {
    const html = render('jaarafrekening');
    expect(html).toMatch(/<fieldset[^>]*><legend[^>]*>Hoe wil je je stroomverbruik invullen\?/);
    expect(html).toMatch(/<input[^>]*type="radio"[^>]*checked=""[^>]*\/><label[^>]*>Mijn jaarafrekening \(snel\)/);
    expect(html).toContain('Bestand van mijn slimme meter (nauwkeuriger)');
    expect(html).toContain('id="importNormal"');
    expect(html).not.toContain('id="csvFile"');
  });

  it('with a file it asks for the file and the panels, not for the yearly figures', () => {
    const html = render('bestand');
    expect(html).toMatch(/<label for="csvFile"/);
    expect(html).toContain('Je bestand blijft op je eigen apparaat. We versturen het niet.');
    for (const id of ['importNormal', 'importDal', 'exportKwh']) expect(html).not.toContain(`id="${id}"`);
    expect(html).toContain('id="kWp"');
    expect(html).toMatch(/<textarea(?![^>]*name=)[^>]*id="csvText"/);
  });
});

describe('after choosing a file', () => {
  it('shows what was read', () => {
    const usage = { from: '2025-12-01', to: '2026-11-30', importKwh: 3504, exportKwh: 1752, gapDays: 0 } as Extract<Upload, { state: 'ok' }>['usage'];
    const html = render('bestand', { state: 'ok', name: 'p1.csv', usage });
    expect(html).toContain('p1.csv');
    expect(html).toContain(usageText(usage));
  });

  it('links a problem to the file button', () => {
    const html = render('bestand', { state: 'error', name: 'gas.csv', problem: 'gas-water' });
    expect(described(html)).toContain(PROBLEM_TEXT['gas-water']);
    expect(fileInput(html)).toContain('aria-invalid="true"');
  });

  it('links the "choose a file first" error to the file button', () => {
    const html = render('bestand', null, { csvFile: 'Kies eerst het bestand' });
    expect(described(html)).toContain('Kies eerst het bestand');
    expect(fileInput(html)).toContain('aria-invalid="true"');
  });

  const table = { header: ['moment', 'afname', 'terug', 'gas'], rows: [['2026-01-01 00:00', '1,5', '2,5', '3']] };
  const map = (warning: Extract<Upload, { state: 'map' }>['warning']): Upload => ({
    state: 'map', name: 'x.csv', table, columns: { time: 0, imp: [1], exp: [2] }, warning,
  });

  it('asks for the columns of an unknown layout, with the proposal selected and an example value', () => {
    const html = render('bestand', map(null));
    for (const [id, label, value] of [
      ['col-time', 'Tijd', '0'],
      ['col-imp', 'Van het net', '1'],
      ['col-imp2', 'Van het net, tweede tarief', ''],
      ['col-exp', 'Teruggeleverd', '2'],
      ['col-exp2', 'Teruggeleverd, tweede tarief', ''],
    ]) {
      expect(html).toContain(`<label for="${id}" class="block font-semibold">${label}</label>`);
      const select = new RegExp(`<select id="${id}".*?</select>`, 's').exec(html)![0];
      expect(/<option value="([^"]*)" selected="">/.exec(select)?.[1], id).toBe(value);
    }
    expect(html).toContain('afname (bijvoorbeeld 1,5)');
  });

  it('warns that a kWh meter is not the meter of the house', () => {
    expect(render('bestand', map('kwh-meter'))).toContain('Voor deze berekening heb je het bestand van je P1-meter nodig.');
  });

  it('says what is wrong with the chosen columns', () => {
    expect(render('bestand', map('implausible'))).toContain(PROBLEM_TEXT.implausible);
  });
});

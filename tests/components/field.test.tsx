// SPDX-License-Identifier: AGPL-3.0-or-later
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Field } from '../../src/components/Field';

const render = (error?: string) =>
  renderToStaticMarkup(<Field id="x" label="Stroomverbruik" hint="Bijvoorbeeld 2500." value="" onChange={() => {}} error={error} />);

describe('Field', () => {
  it('links the hint and the error, and marks the field invalid', () => {
    const out = render('Vul je stroomverbruik in.');
    expect(out).toContain('aria-describedby="x-hint x-error"');
    expect(out).toContain('aria-invalid="true"');
    expect(out).toMatch(/<p[^>]*id="x-error"[^>]*>Vul je stroomverbruik in\.<\/p>/);
  });

  it('links only the hint when there is no error', () => {
    const out = render();
    expect(out).toContain('aria-describedby="x-hint"');
    expect(out).not.toContain('aria-invalid');
  });

  it('has a visible label for the input, decimal keyboard and no number spinner', () => {
    const out = render();
    expect(out).toMatch(/<label[^>]*for="x"[^>]*>Stroomverbruik<\/label>/);
    expect(out).toContain('inputMode="decimal"');
    expect(out).not.toContain('type="number"');
  });

  it('a screen reader also hears the unit', () => {
    const out = renderToStaticMarkup(<Field id="x" label="Teruggeleverd" hint="Bijvoorbeeld 3000." suffix="kWh" error="Vul een getal in." value="" onChange={() => {}} />);
    expect(out).toContain('aria-describedby="x-hint x-unit x-error"');
    expect(out).toMatch(/<span id="x-unit"[^>]*>kWh<\/span>/);
  });
});

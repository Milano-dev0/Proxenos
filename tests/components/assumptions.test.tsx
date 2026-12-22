// SPDX-License-Identifier: AGPL-3.0-or-later
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { defaultForm } from '../../src/app/form';
import { EDIT_LABELS } from '../../src/app/format';
import { Assumptions } from '../../src/components/Assumptions';
import { BATTERY, FEED_IN_COST, FLEX_DEFAULT, TAX } from '../../src/config/tariffs-2027';
import { referenceResult } from './result-fixture';

const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replaceAll(' ', ' ').replace(/\s+/g, ' ');
const noop = () => {};

describe('Assumptions', () => {
  const html = renderToStaticMarkup(<Assumptions form={defaultForm()} errors={{}} onEdit={noop} />);
  const t = text(html);

  it('lists the ten edits and the two appliance values, each with a field', () => {
    for (const label of Object.values(EDIT_LABELS)) expect(t).toContain(label.charAt(0).toUpperCase() + label.slice(1));
    expect(t).toContain('Verbruik per wasbeurt');
    expect(t).toContain('Verbruik per vaatwasbeurt');
    for (const id of [...Object.keys(EDIT_LABELS).map((k) => `edits.${k}`), 'washKwh', 'dishKwh']) {
      expect(html).toContain(`id="${id}"`);
    }
  });

  it('shows current values with their source and check date', () => {
    expect(t).toContain('tussen 85 en 92 %');
    expect(t).toContain('tussen € 0,00 en € 0,10 per kWh');
    expect(html).toContain(`href="${BATTERY.roundTrip.sourceUrl}"`);
    expect(html).toContain(`href="${FEED_IN_COST.sourceUrl}"`);
    expect(html).toContain(`href="${FLEX_DEFAULT.washKwh.sourceUrl}"`);
    expect(t).toContain('gecontroleerd op 8 december 2026');
  });

  it('shows VAT, the tax refund and the feed-in minimum read-only', () => {
    expect(t).toContain('21 %');
    expect(t).toContain('€ 628,69');
    expect(t).toContain('50 %');
    expect(t.match(/verandert de besparing niet/g)).toHaveLength(1); // the tax refund; VAT is in every dynamic price
    expect(t).toContain('wettelijk tarief');
    expect(t).toContain('wettelijk minimum');
    expect(html).toContain(`href="${TAX.minFeedInShare.sourceUrl}"`);
    expect(html).not.toContain('id="vat"');
  });

  it('lists the price periods with their resolution and filled days', () => {
    const r = text(renderToStaticMarkup(<Assumptions form={defaultForm()} errors={{}} onEdit={noop} result={referenceResult()} />));
    expect(r).toContain('dec 2025 t/m nov 2026: kwartierprijzen');
    expect(r).toContain('dec 2024 t/m nov 2025: uurprijzen tot oktober 2025, daarna kwartierprijzen');
    expect(r).toContain('dec 2023 t/m nov 2024: uurprijzen');
    expect(r).toContain('21 november 2026 ontbrak; aangevuld met de dag ervoor');
  });

  it('shows an edit error next to its field', () => {
    const e = renderToStaticMarkup(
      <Assumptions form={{ ...defaultForm(), edits: { roundTrip: '150' } }} errors={{ 'edits.roundTrip': 'Vul een percentage in.' }} onEdit={noop} />,
    );
    expect(e).toContain('aria-describedby="edits.roundTrip-hint edits.roundTrip-unit edits.roundTrip-error"');
    expect(e).toContain('value="150"');
  });
});

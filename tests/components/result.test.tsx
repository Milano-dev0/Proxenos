// SPDX-License-Identifier: AGPL-3.0-or-later
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Result } from '../../src/components/Result';
import { referenceResult } from './result-fixture';

const out = renderToStaticMarkup(<Result result={referenceResult()} />).replaceAll(' ', ' ');
const text = out.replace(/<[^>]+>/g, ' ');

describe('Result', () => {
  it('shows the five options with shifting before the battery', () => {
    const order = ['Niets doen', 'Verbruik verschuiven', 'Dynamisch contract', 'Thuisbatterij', 'Een jaar wachten'].map((t) =>
      out.indexOf(`>${t}</h3>`),
    );
    expect(order.every((i) => i > 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it('gives each option its range in words and its best variant', () => {
    expect(text).toContain('Tussen € 65 per jaar extra kosten en € 335 per jaar besparing, waarschijnlijk rond € 115 besparing');
    expect(text).toContain('Beste keuze binnen deze optie: dynamisch + verschuiven');
  });

  it('shows the battery payback and what waiting gains besides money', () => {
    expect(text).toContain('Terugverdientijd: ongeveer 12 jaar');
    expect(text).toContain('Na een jaar heb je je eerste jaarafrekening zonder salderen en weet je beter wat je verbruikt.');
  });

  it('waiting: a one-off amount, what you can do meanwhile, and no "best choice" of one', () => {
    expect(text).toContain('Een batterij is dan naar verwachting eenmalig tussen € 240 en € 360 goedkoper.');
    expect(text).toContain('Ondertussen kun je wel je verbruik verschuiven of een ander contract kiezen.');
    expect(text).not.toContain('Beste keuze binnen deze optie: een jaar wachten');
  });

  it('shows the price date and the notes', () => {
    expect(text).toContain('prijsdata t/m november 2026');
    expect(text).toContain('Met jouw eigen waarde voor: rendement van de batterij.');
  });

  it('sends people to their contract before the next step', () => {
    expect(out).toContain('<a href="/contract">Eerst je contract checken</a>');
    expect(out.indexOf('Eerst je contract checken')).toBeLessThan(out.indexOf('Volgende stap'));
  });

  it('never shows NaN or undefined', () => {
    expect(text).not.toMatch(/NaN|undefined/);
  });
});

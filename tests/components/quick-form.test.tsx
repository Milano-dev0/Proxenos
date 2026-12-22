// SPDX-License-Identifier: AGPL-3.0-or-later
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { defaultForm } from '../../src/app/form';
import { QuickForm } from '../../src/components/QuickForm';

describe('QuickForm before the island has loaded', () => {
  const html = renderToStaticMarkup(<QuickForm form={defaultForm()} errors={{}} onChange={() => {}} upload={null} onUpload={() => {}} onSubmit={() => {}} busy={false} />);

  it('a native submit goes nowhere, so the numbers never reach a server log', () => {
    expect(html).toMatch(/<form[^>]*method="dialog"/);
  });

  it('asks whether the dishwasher can move to daytime, which is what the engine does with it', () => {
    expect(html).toContain('De vaatwasser kan ook overdag draaien');
    expect(html).not.toContain('draait al overdag');
  });
});

// SPDX-License-Identifier: AGPL-3.0-or-later
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PartnerFacts } from '../../src/components/PartnerFacts';
import { approved } from '../config/partner-fixture';

describe('PartnerFacts', () => {
  it('says so when there are no partners', () => {
    expect(renderToStaticMarkup(<PartnerFacts partners={[]} />)).toContain('Wij hebben nog geen partners.');
  });

  it('shows every field of a partner, and the normal link instead of the referral link', () => {
    const p = approved({ conditions: 'Geen kortingscodes', trackingNote: 'Het netwerk telt je klik', cookieDays: 30, termsCheckedOn: '2026-12-08' });
    const html = renderToStaticMarkup(<PartnerFacts partners={[p]} />);
    for (const s of [p.name, p.commission, 'Geen kortingscodes', 'Het netwerk telt je klik', '30 dagen', '8 december 2026']) expect(html).toContain(s);
    expect(html).toContain(`href="${p.termsUrl}"`);
    expect(html).toContain(`href="${p.nonReferralUrl}"`);
    expect(html).not.toContain(p.referralUrl);
  });
});

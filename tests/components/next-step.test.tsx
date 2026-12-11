// SPDX-License-Identifier: AGPL-3.0-or-later
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { NextStep } from '../../src/components/NextStep';
import { NEUTRAL_LINKS } from '../../src/config/partners';
import { approved } from '../config/partner-fixture';

const html = (el: React.ReactElement) => renderToStaticMarkup(el).replaceAll('&#x27;', "'");

describe('NextStep', () => {
  it('without partners: the neutral link and "Wij hebben (nog) geen partners"', () => {
    const out = html(<NextStep best="dynamisch" partners={[]} tenant={{ referralsOn: true }} />);
    expect(out).toContain('Wij hebben (nog) geen partners');
    expect(out).toContain(NEUTRAL_LINKS.find((l) => l.forCards.includes('dynamisch'))!.url);
  });

  it('with an approved partner: the labelled referral, the normal link and the cookie line', () => {
    const p = approved();
    const out = html(<NextStep best="dynamisch" partners={[p]} tenant={{ referralsOn: true }} />);
    expect(out).toContain(p.referralUrl);
    expect(out).toContain(`Referral: wij krijgen ${p.commission} als je via ${p.name}`);
    expect(out).toContain(p.nonReferralUrl);
    expect(out).toContain(`Na je klik plaatst ${p.network} een cookie van ${p.cookieDays} dagen om de doorverwijzing te tellen.`);
  });

  it('no cookie line for cookie-free tracking', () => {
    const out = html(<NextStep best="dynamisch" partners={[approved({ cookieDays: 0 })]} tenant={{ referralsOn: true }} />);
    expect(out).not.toContain('een cookie van');
  });

  it('no referral link for a tenant with referrals off', () => {
    const p = approved();
    expect(html(<NextStep best="dynamisch" partners={[p]} tenant={{ referralsOn: false }} />)).not.toContain(p.referralUrl);
  });

  it('no referral link when shifting is the best option', () => {
    const p = approved({ forCards: ['verschuiven', 'dynamisch'] });
    const out = html(<NextStep best="verschuiven" partners={[p]} tenant={{ referralsOn: true }} />);
    expect(out).not.toContain(p.referralUrl);
    expect(out).toContain('Je hoeft nu niets te kopen of af te sluiten.');
  });

  it('shows the donation line without a link while the donation URL is a placeholder', () => {
    const out = html(<NextStep best="niets" partners={[]} tenant={{ referralsOn: true }} />);
    const line = out.slice(out.indexOf('Heeft dit je geholpen?'));
    expect(line).toContain('Steun dit project met een vrijwillige bijdrage.');
    expect(line.slice(0, line.indexOf('</p>'))).not.toContain('<a');
  });
});

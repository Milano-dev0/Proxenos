// SPDX-License-Identifier: AGPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import { linkablePartners, NEUTRAL_LINKS, PARTNERS, partnerProblems } from '../../src/config/partners';
import { approved } from './partner-fixture';

describe('partners', () => {
  it('has no partner that may not be linked (the CI gate)', () => {
    expect(partnerProblems(PARTNERS)).toEqual([]);
  });

  it('flags a partner whose terms do not allow an advice site', () => {
    const p = partnerProblems([approved({ name: 'X', allowedOnAdviceSite: false })]);
    expect(p).toHaveLength(1);
    expect(p[0]).toContain('X');
  });

  it('flags a partner whose terms were never checked', () => {
    expect(partnerProblems([approved({ termsCheckedOn: undefined })])).toHaveLength(1);
  });

  it('links no partner when the tenant has referrals off', () => {
    expect(linkablePartners('dynamisch', [approved()], { referralsOn: false })).toEqual([]);
  });

  it('links no partner when the best option is doing nothing or shifting', () => {
    expect(linkablePartners('niets', [approved({ forCards: ['niets'] })], { referralsOn: true })).toEqual([]);
    expect(linkablePartners('verschuiven', [approved({ forCards: ['verschuiven'] })], { referralsOn: true })).toEqual([]);
  });

  it('links an approved partner for its option', () => {
    const p = approved();
    expect(linkablePartners('dynamisch', [p], { referralsOn: true })).toEqual([p]);
    expect(linkablePartners('batterij', [p], { referralsOn: true })).toEqual([]);
  });

  it('never links a partner that is not approved', () => {
    expect(linkablePartners('dynamisch', [approved({ allowedOnAdviceSite: false })], { referralsOn: true })).toEqual([]);
    expect(linkablePartners('dynamisch', [approved({ termsCheckedOn: undefined })], { referralsOn: true })).toEqual([]);
  });

  it('has neutral links on https only', () => {
    for (const l of NEUTRAL_LINKS) expect(l.url.startsWith('https://')).toBe(true);
  });
});

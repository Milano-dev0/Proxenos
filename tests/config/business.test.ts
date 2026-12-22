// SPDX-License-Identifier: AGPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import { isPlaceholder, liveDomainProblems, missingBusinessDetails, telLink, type BusinessDetails } from '../../src/config/business';

// Made-up details, never the real ones: these tests must keep passing after those are filled in.
const filled: BusinessDetails = {
  name: 'Voorbeeld',
  address: 'Voorbeeldstraat 1, 1234 AB Voorbeeldstad',
  email: 'info@example.com',
  phone: '010 000 00 00',
  kvk: '12345678',
  vatId: 'NL000000000B00',
  mailProvider: 'Voorbeeldmail',
  donationUrl: 'https://example.com/doneer',
};
const empty = Object.fromEntries(Object.keys(filled).map((k) => [k, `{{${k}}}`])) as unknown as BusinessDetails;
const REQUIRED = ['name', 'address', 'email', 'phone', 'kvk', 'vatId', 'mailProvider'];

describe('business details', () => {
  it('lists every required field that still holds a placeholder; a donation link is optional', () => {
    expect(missingBusinessDetails(empty)).toEqual(REQUIRED);
    expect(missingBusinessDetails({ ...filled, donationUrl: empty.donationUrl })).toEqual([]);
  });

  it('keeps listing the rest when only some are filled in', () => {
    expect(missingBusinessDetails({ ...empty, kvk: filled.kvk })).toEqual(REQUIRED.filter((k) => k !== 'kvk'));
  });

  it('counts an empty field as missing', () => {
    expect(missingBusinessDetails({ ...filled, phone: ' ' })).toEqual(['phone']);
  });

  it('recognises a {{…}} placeholder', () => {
    expect(isPlaceholder('{{X}}')).toBe(true);
    expect(isPlaceholder('info@proxenos.xyz')).toBe(false);
    expect(isPlaceholder(' '), 'an empty field').toBe(true);
  });

  it.each([['010 123 45 67', 'tel:0101234567'], ['+31 (0)10 123 45 67', 'tel:+31101234567'], ['+31-10-1234567', 'tel:+31101234567']])('makes a phone link of %s', (phone, link) => {
    expect(telLink(phone)).toBe(link);
  });
});

describe('the lock on the live domain', () => {
  const live = { routes: [{ pattern: 'proxenos.xyz', custom_domain: true }] };

  it('allows the test address without business details', () => expect(liveDomainProblems({}, empty)).toEqual([]));
  it('blocks a domain while details are missing', () => {
    expect(liveDomainProblems(live, empty)).toEqual(REQUIRED);
    expect(liveDomainProblems({ route: 'proxenos.xyz/*' }, empty)).toEqual(REQUIRED);
    expect(liveDomainProblems({ env: { production: live } }, empty)).toEqual(REQUIRED);
    expect(liveDomainProblems(live, { ...filled, vatId: empty.vatId })).toEqual(['vatId']);
  });
  it('allows a domain once everything is filled in', () => expect(liveDomainProblems(live, filled)).toEqual([]));
});

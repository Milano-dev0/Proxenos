// SPDX-License-Identifier: AGPL-3.0-or-later
import type { Partner } from '../../src/config/partners';

/** A partner that may be linked: terms read and allowed. */
export const approved = (over: Partial<Partner> = {}): Partner => ({
  name: 'Vergelijker',
  type: 'comparator',
  network: 'daisycon',
  commission: '€20',
  cookieDays: 30,
  trackingNote: 'Na je klik telt Daisycon de doorverwijzing.',
  conditions: 'geen',
  termsUrl: 'https://example.org/voorwaarden',
  termsCheckedOn: '2026-12-08',
  allowedOnAdviceSite: true,
  referralUrl: 'https://example.org/ref?id=proxenos',
  nonReferralUrl: 'https://example.org/',
  forCards: ['dynamisch'],
  ...over,
});

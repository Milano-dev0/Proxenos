// SPDX-License-Identifier: AGPL-3.0-or-later
// Referral partners (requirements: Openness §1b). Only the user adds partners here, after reading their terms.
// The engine never reads this file (isolation test): partners can't change the advice.
import type { CardId } from '../engine';

export interface Partner {
  name: string;
  type: 'comparator' | 'supplier' | 'battery-brand' | 'quote-platform';
  network: 'daisycon' | 'awin' | 'direct' | 'other';
  /** An amount or range in euros, or "nog geen afspraak". */
  commission: string;
  /** How long the network or advertiser tracks after a click; 0 for cookie-free tracking. */
  cookieDays: number;
  trackingNote: string;
  conditions: string;
  termsUrl: string;
  termsCheckedOn?: string;
  /** Set by the user after reading the terms. */
  allowedOnAdviceSite: boolean;
  referralUrl: string;
  nonReferralUrl: string;
  /** The options this partner fits. */
  forCards: CardId[];
}

export const PARTNERS: Partner[] = [];

/** Plain links without referral: shown in Volgende stap whatever the partners are. */
export const NEUTRAL_LINKS: { label: string; url: string; forCards: CardId[] }[] = [
  {
    label: 'Vergelijk energiecontracten bij de Consumentenbond',
    url: 'https://www.consumentenbond.nl/energie-vergelijken',
    forCards: ['dynamisch'],
  },
  {
    label: 'Lees over thuisbatterijen bij Milieu Centraal',
    url: 'https://www.milieucentraal.nl/energie-besparen/zonnepanelen/thuisbatterij-zonne-energie-opslaan/',
    forCards: ['batterij'],
  },
];

const approvedPartner = (p: Partner) => p.allowedOnAdviceSite === true && Boolean(p.termsCheckedOn);

/** Partners that must not be linked anywhere. A test runs this on PARTNERS, so CI fails on any. */
export function partnerProblems(partners: Partner[]): string[] {
  return partners
    .filter((p) => !approvedPartner(p))
    .map((p) => `${p.name}: ${p.allowedOnAdviceSite ? 'termsCheckedOn ontbreekt' : 'allowedOnAdviceSite is niet true'}`);
}

/** Partners to show for the best option. None for niets/verschuiven, none when the tenant has referrals off. */
export function linkablePartners(best: CardId, partners: Partner[], tenant: { referralsOn: boolean }): Partner[] {
  if (!tenant.referralsOn || best === 'niets' || best === 'verschuiven') return [];
  return partners.filter((p) => approvedPartner(p) && p.forCards.includes(best));
}

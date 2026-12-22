// SPDX-License-Identifier: AGPL-3.0-or-later
// Business details required on every page (ACM, art. 3:15d BW). Fill these in after KvK registration.
// While a required {{…}} placeholder remains, the site shows the "bedrijfsgegevens ontbreken" banner and a test
// blocks a domain in wrangler.jsonc.

export interface BusinessDetails {
  name: string;
  address: string;
  email: string;
  phone: string;
  kvk: string;
  vatId: string;
  /** The company that handles our mailbox: it receives what people email us, so /privacy names it. Outside the EU? Then /privacy must also say so, and on what basis (art. 13 AVG). */
  mailProvider: string;
  /** Optional: without a link the site doesn't ask for a contribution. */
  donationUrl: string;
}

export const BUSINESS: BusinessDetails = {
  name: '{{BEDRIJFSNAAM}}',
  address: '{{ADRES}}',
  email: '{{EMAIL}}',
  phone: '{{TELEFOON}}',
  kvk: '{{KVK}}',
  vatId: '{{BTW_ID}}',
  mailProvider: '{{MAILDIENST}}',
  donationUrl: '{{DONATIE_URL}}',
};

/** Not filled in yet: empty, or still a {{…}} placeholder. */
export const isPlaceholder = (v: string): boolean => !v.trim() || /\{\{.+\}\}/.test(v);

/** "+31 (0)10 123 45 67" is dialled without the (0). */
export const telLink = (phone: string): string => `tel:${phone.replace('(0)', '').replace(/[^+\d]/g, '')}`;

/** The required fields that are empty or still hold a placeholder. */
export function missingBusinessDetails(b: BusinessDetails = BUSINESS): (keyof BusinessDetails)[] {
  return (Object.keys(b) as (keyof BusinessDetails)[]).filter((k) => k !== 'donationUrl' && isPlaceholder(b[k]));
}

/** What blocks going live: a domain in wrangler.jsonc needs complete business details. The workers.dev test address doesn't.
 * It can't see a domain connected in Cloudflare's dashboard, so never do that by hand. */
export const liveDomainProblems = (wrangler: Record<string, unknown>, b: BusinessDetails = BUSINESS): (keyof BusinessDetails)[] =>
  [wrangler, ...Object.values((wrangler.env ?? {}) as Record<string, Record<string, unknown>>)].some((c) => c.routes || c.route) ? missingBusinessDetails(b) : [];

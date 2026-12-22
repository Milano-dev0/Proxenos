// SPDX-License-Identifier: AGPL-3.0-or-later
// Business details required on every page (ACM, art. 3:15d BW). Fill these in after KvK registration.
// While a required {{…}} placeholder remains, the site shows the "bedrijfsgegevens ontbreken" banner and a test
// blocks connecting a domain.

export interface BusinessDetails {
  name: string;
  address: string;
  email: string;
  phone: string;
  kvk: string;
  vatId: string;
  /** The company that handles our mailbox: it receives what people email us, so /privacy names it. */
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

export const isPlaceholder = (v: string): boolean => /\{\{.+\}\}/.test(v);

/** The required fields that are empty or still hold a placeholder. */
export function missingBusinessDetails(b: BusinessDetails = BUSINESS): (keyof BusinessDetails)[] {
  return (Object.keys(b) as (keyof BusinessDetails)[]).filter((k) => k !== 'donationUrl' && (isPlaceholder(b[k]) || !b[k].trim()));
}

/** What blocks going live: a domain in wrangler.jsonc needs complete business details. The workers.dev test address doesn't. */
export const liveDomainProblems = (wrangler: Record<string, unknown>, b: BusinessDetails = BUSINESS): (keyof BusinessDetails)[] =>
  wrangler.routes || wrangler.route ? missingBusinessDetails(b) : [];

// SPDX-License-Identifier: AGPL-3.0-or-later
// Business details required on every page (ACM, art. 3:15d BW). Fill these in after KvK registration.
// While any {{…}} placeholder remains, the site shows the "bedrijfsgegevens ontbreken" banner.

export interface BusinessDetails {
  name: string;
  address: string;
  email: string;
  phone: string;
  kvk: string;
  vatId: string;
  donationUrl: string;
}

export const BUSINESS: BusinessDetails = {
  name: '{{BEDRIJFSNAAM}}',
  address: '{{ADRES}}',
  email: '{{EMAIL}}',
  phone: '{{TELEFOON}}',
  kvk: '{{KVK}}',
  vatId: '{{BTW_ID}}',
  donationUrl: '{{DONATIE_URL}}',
};

export const isPlaceholder = (v: string): boolean => /\{\{.+\}\}/.test(v);

/** The fields that still hold a placeholder. */
export function missingBusinessDetails(b: BusinessDetails = BUSINESS): (keyof BusinessDetails)[] {
  return (Object.keys(b) as (keyof BusinessDetails)[]).filter((k) => isPlaceholder(b[k]));
}

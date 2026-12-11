// SPDX-License-Identifier: AGPL-3.0-or-later
// The site's own configuration. A tenant may change branding and referrals, never the calculation.

export interface Tenant {
  name: string;
  referralsOn: boolean;
}

export const TENANT: Tenant = { name: 'Proxenos', referralsOn: true };

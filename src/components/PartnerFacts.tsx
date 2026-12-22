// SPDX-License-Identifier: AGPL-3.0-or-later
// Everything we know about each partner, for /open. No referral links here: those only go through PartnerLink.
// All texts are concept (B1) — laten controleren.
import { day } from '../app/assumptions';
import { CARD_TITLES } from '../app/format';
import type { Partner } from '../config/partners';

const TYPES: Record<Partner['type'], string> = {
  comparator: 'vergelijkingssite',
  supplier: 'energieleverancier',
  'battery-brand': 'batterijmerk',
  'quote-platform': 'site waar je offertes aanvraagt',
};
const NETWORKS: Record<Partner['network'], string> = { daisycon: 'Daisycon', awin: 'Awin', direct: 'geen, rechtstreeks', other: 'een ander netwerk' };

export function PartnerFacts({ partners }: { partners: Partner[] }) {
  if (partners.length === 0) return <p className="mt-2">Wij hebben nog geen partners. We verdienen nu dus niets aan links.</p>;
  return partners.map((p) => (
    <div key={p.name} className="mt-4">
      <h4 className="font-bold">{p.name}</h4>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4">
        <dt>Soort</dt>
        <dd>{TYPES[p.type]}</dd>
        <dt>Netwerk</dt>
        <dd>{NETWORKS[p.network]}</dd>
        <dt>Vergoeding</dt>
        <dd>{p.commission}</dd>
        <dt>Cookie</dt>
        <dd>{p.cookieDays > 0 ? `${p.cookieDays} dagen na je klik` : 'geen'}</dd>
        <dt>Na je klik</dt>
        <dd>{p.trackingNote}</dd>
        <dt>Voorwaarden</dt>
        <dd>
          {p.conditions} (<a href={p.termsUrl} rel="noopener">lees ze zelf</a>
          {p.termsCheckedOn && `, gecontroleerd op ${day(p.termsCheckedOn)}`})
        </dd>
        <dt>Past bij</dt>
        <dd>{p.forCards.map((c) => CARD_TITLES[c].toLowerCase()).join(', ')}</dd>
        <dt>Zonder referral</dt>
        <dd>
          <a href={p.nonReferralUrl} rel="noopener">Ga direct naar {p.name}</a>
        </dd>
      </dl>
    </div>
  ));
}

// SPDX-License-Identifier: AGPL-3.0-or-later
// The only place a referral URL is rendered. Label, normal link and cookie line always come with it.
import type { Partner } from '../config/partners';

export function PartnerLink({ partner: p }: { partner: Partner }) {
  return (
    <li className="mt-3">
      <a href={p.referralUrl} rel="sponsored noopener" className="inline-block py-2 font-semibold">
        {p.name}
      </a>
      <p className="text-muted">
        Referral: wij krijgen {p.commission} als je via {p.name} een contract of offerte afsluit. Liever zonder
        referral? <a href={p.nonReferralUrl} rel="noopener">Ga direct naar {p.name}</a>.
      </p>
      {p.cookieDays > 0 && (
        <p className="text-muted">
          Na je klik plaatst {p.network} een cookie van {p.cookieDays} dagen om de doorverwijzing te tellen.
        </p>
      )}
    </li>
  );
}

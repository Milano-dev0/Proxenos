// SPDX-License-Identifier: AGPL-3.0-or-later
// "Volgende stap" below the result. The advice is computed before this renders; partners can't change it.
import { BUSINESS, isPlaceholder } from '../config/business';
import { linkablePartners, NEUTRAL_LINKS, PARTNERS, type Partner } from '../config/partners';
import { TENANT } from '../config/tenants/default';
import type { CardId } from '../engine';
import { PartnerLink } from './PartnerLink';

export function NextStep({
  best,
  partners = PARTNERS,
  tenant = TENANT,
}: {
  best: CardId;
  partners?: Partner[];
  tenant?: { referralsOn: boolean };
}) {
  const nothingToBuy = best === 'niets' || best === 'verschuiven' || best === 'wachten';
  const neutral = NEUTRAL_LINKS.filter((l) => l.forCards.includes(best));
  const linked = linkablePartners(best, partners, tenant);

  return (
    <section aria-labelledby="volgende-stap" className="mt-8">
      <h2 id="volgende-stap" className="text-xl font-bold">
        Volgende stap
      </h2>
      {nothingToBuy ? (
        <p className="mt-2">Je hoeft nu niets te kopen of af te sluiten.</p>
      ) : (
        <>
          <ul className="mt-2">
            {neutral.map((l) => (
              <li key={l.url}>
                <a href={l.url} rel="noopener" className="inline-block py-2">
                  {l.label}
                </a>
              </li>
            ))}
            {linked.map((p) => (
              <PartnerLink key={p.name} partner={p} />
            ))}
          </ul>
          {linked.length === 0 && <p className="mt-2 text-muted">Wij hebben (nog) geen partners.</p>}
        </>
      )}
      <p className="mt-6">
        Heeft dit je geholpen?{' '}
        {isPlaceholder(BUSINESS.donationUrl) ? (
          'Steun dit project met een vrijwillige bijdrage.'
        ) : (
          <a href={BUSINESS.donationUrl} rel="noopener">
            Steun dit project met een vrijwillige bijdrage.
          </a>
        )}
      </p>
    </section>
  );
}

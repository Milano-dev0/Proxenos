# Verwerkingsregister (art. 30 AVG)

Concept – laten controleren. Bijgewerkt op 22 december 2026. Hoort bij versie 1 van [de privacyverklaring](../src/pages/privacy.astro).

Verwerkingsverantwoordelijke: zie `src/config/business.ts` (nog in te vullen).

| | Site tonen en beschermen | Vragen beantwoorden |
|---|---|---|
| Doel | Pagina's versturen, aanvallen tegenhouden, bezoek tellen zonder script | Vragen, klachten en meldingen afhandelen |
| Grondslag | Gerechtvaardigd belang (art. 6 lid 1 onder f) | Gerechtvaardigd belang (art. 6 lid 1 onder f) |
| Van wie | Bezoekers | Mensen die mailen of bellen |
| Gegevens | IP-adres, opgevraagde pagina, browsergegevens | Naam, mailadres of telefoonnummer, inhoud van het bericht |
| Ontvangers | Cloudflare, Inc. (verwerker voor de logs die wij kunnen zien; zelf verantwoordelijk voor andere gegevens, zie [hun privacybeleid](https://www.cloudflare.com/privacypolicy/)) | Mailbedrijf (nog in te vullen, `mailProvider`) |
| Buiten de EU | Verenigde Staten: EU-U.S. Data Privacy Framework, anders standaardcontractbepalingen ([DPA](https://www.cloudflare.com/cloudflare-customer-dpa/)) | Hangt af van het mailbedrijf: nog invullen |
| Bewaartermijn | In ons dashboard maximaal 31 dagen; Cloudflare noemt zelf geen vaste termijn | Maximaal 1 jaar na het laatste bericht |
| Beveiliging | HTTPS, strenge browserregels (CSP), geen servercode, geen database, tweestapsverificatie op de accounts (controleren) | Mailaccount met sterk wachtwoord en tweestapsverificatie (controleren) |

**Niet verwerkt:** verbruik, meterbestand en uitkomst. Die blijven in de browser van de bezoeker; een browsertest controleert dat bij elke wijziging (`e2e/privacy.spec.ts`).

**Bijwerken als:** er een eerste partner, een betaaldienst voor bijdragen, bezoekersstatistieken of een ander mailbedrijf bij komt.

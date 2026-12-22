# Een eigen versie voor organisaties

Concept – laten controleren. Dit is nog niet te koop. We beschrijven hier wat het zou zijn, zodat de code er klaar voor is.

Een energiecoöperatie of gemeente kan later een eigen versie van Proxenos krijgen.

## Wat krijgt een organisatie?

- Een eigen naam, logo en kleuren
- Contactgegevens van het lokale energieloket
- Informatie over lokale subsidies
- Onderhoud van de tarieven en de regels
- Hosting en hulp bij problemen

## Wat krijgt een organisatie niet?

- **Een andere berekening.** De aannames, tarieven en uitkomsten zijn voor iedereen hetzelfde.
- **Inkomsten uit links naar partners.** In een eigen versie kunnen die links uit.
- **Gegevens van bezoekers.** Ook hier blijft alles op het apparaat van de bezoeker.

Voor elke versie gelden dezelfde regels voor privacy, beveiliging en toegankelijkheid.

## Zo zit het in de code

- Elke organisatie krijgt een bestand in `src/config/tenants/`. Daarin staan nu alleen de naam en of links naar partners aanstaan. Logo, kleuren en lokale informatie moeten we nog bouwen.
- De rekenkern kan dat bestand niet lezen. `tests/engine/isolation.test.ts` controleert dat bij elke wijziging.
- `tests/components/next-step.test.tsx` controleert dat er geen link naar een partner verschijnt als die uitstaan.
- Elke versie wordt apart gebouwd en krijgt een eigen adres bij Cloudflare.

De code is open onder de AGPL-3.0. Wie een aangepaste versie online zet, moet ook die code delen.

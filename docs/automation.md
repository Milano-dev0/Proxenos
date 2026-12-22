# Wat gaat vanzelf, en wat doe jij?

Concept – laten controleren.

De site houdt zichzelf bij. Je krijgt alleen bericht als er iets stuk is of als jij iets moet beslissen. Dat bericht is een issue op GitHub met het label `automatisch`. GitHub stuurt je daar een e-mail over, als je meldingen aanstaan.

## Wat draait wanneer?

De tijden zijn in UTC. In Nederland is het 1 of 2 uur later. GitHub start taken soms wat later dan gepland.

| Taak | Wanneer | Wat doet het? | Als het misgaat |
|---|---|---|---|
| Online zetten (Cloudflare) | na elke merge in `main` | Bouwt de site en zet haar online. Elke pull request krijgt een voorbeeld. | De vorige versie blijft staan. Bekijk de uitslag bij de commit op GitHub. |
| `ci` | bij elke pull request | Alle tests. Zonder groene tests kan er niets in `main`. | De pull request blijft wachten. |
| `monitor`, elk uur | 17 minuten na elk uur | Vult de rekentool in op de echte site en kijkt of er een advies komt. | Issue "De site werkt niet" |
| `monitor`, elke week | dinsdag 06:43 | Alle tests op de echte site, ook toegankelijkheid en beveiliging. | Issue "De wekelijkse test van de site is mislukt" |
| | | Test alle links en bronnen. | Issue "Een link werkt niet meer" |
| | | Kijkt of elke bron het laatste jaar is gecontroleerd, of de stroomprijzen nieuw genoeg zijn en of alle taken aanstaan. | Issue "Er loopt onderhoud achter" |
| `refresh`, prijzen | de 2e van de maand, 05:23 | Haalt nieuwe stroomprijzen op, controleert ze en maakt een pull request. Die gaat vanzelf online als alle tests groen zijn. | Issue "Nieuwe stroomprijzen ophalen is mislukt" |
| `refresh`, zon | 15 januari, 05:23 | Haalt de zonneprofielen opnieuw op. Alleen als de cijfers anders zijn, komt er een pull request. Die wacht op jou. | Issue "Nieuwe zonneprofielen ophalen is mislukt" |
| Dependabot en `auto-merge` | maandag en donderdag 06:00 (Nederlandse tijd) | Kleine updates gaan vanzelf online als alle tests groen zijn. Een nieuwe versie moet eerst 7 dagen oud zijn. Updates voor beveiligingslekken komen meteen. | De pull request blijft open staan. |
| CodeQL en `scorecard` | bij elke pull request en elke week | Zoeken naar onveilige code en instellingen. | Een melding bij Security, Code scanning |

Een issue komt maar één keer, ook als het probleem dagen duurt. Slaagt de controle weer? Dan sluit het issue vanzelf.

## Wat gaat nooit vanzelf?

- **Grote updates.** Die krijgen het label `wacht-op-jou`.
- **Tarieven en regels** (`src/config/tariffs-*.ts`).
- **Partners** (`src/config/partners.ts`).
- **Versies voor klanten** (`src/config/tenants/`).
- **Nieuwe zonneprofielen**, want die veranderen het advies voor iedereen.

## Wat doe je als...

**...de site niet werkt?** Open de site zelf. Doet die het ook niet? Ga in Cloudflare naar Workers & Pages, `proxenos`, Deployments. Kies een versie die het wel deed en zet die terug (Rollback). Let op: bij de volgende merge komt de nieuwste code weer online. Zoek dus eerst de fout.

**...er een update op je wacht?** Lees wat er verandert. Zijn alle tests groen en snap je de verandering? Dan kun je de pull request mergen. Twijfel je? Laat hem staan. Er gaat niets stuk.

**...de stroomprijzen niet vernieuwen?** De site blijft werken met de oude prijzen. Meestal ligt het aan de bron. Start de taak een dag later opnieuw: Actions, `refresh`, Run workflow.

**...je alles even stil wilt zetten?** Ga naar Actions, kies de taak en klik op Disable workflow. Je krijgt daar dan wel een issue over, zodat je het niet vergeet.

## De sleutel voor nieuwe prijzen

GitHub start de tests niet vanzelf bij een pull request die met de ingebouwde sleutel is gemaakt. Daarom gebruikt `refresh` een eigen GitHub App. Die mag alleen in deze repo code en pull requests schrijven. De sleutel zit in de omgeving `refresh`, die alleen `main` mag gebruiken.

Zo maak je de app, één keer:

1. Ga naar [een nieuwe GitHub App](https://github.com/settings/apps/new).
2. Naam: iets unieks, bijvoorbeeld `proxenos-prijzen`. Homepage URL: het adres van deze repo.
3. Zet bij Webhook het vinkje Active uit.
4. Kies bij Repository permissions: Contents "Read and write" en Pull requests "Read and write". Verder niets.
5. Kies "Only on this account" en klik op Create GitHub App.
6. Kopieer de Client ID.
7. Klik bij Private keys op Generate a private key. Je krijgt een bestand.
8. Klik links op Install App en kies alleen deze repo.
9. Zet in de repo onder Settings, Environments, `refresh` de variabele `APP_CLIENT_ID` en het geheim `APP_PRIVATE_KEY` (de hele inhoud van het bestand).
10. Verwijder het bestand van je computer.

Is de sleutel uitgelekt? Verwijder hem bij de app, maak een nieuwe en vervang het geheim.

## Goed om te weten

- **Na 60 dagen zonder activiteit zet GitHub alle geplande taken uit.** De nieuwe prijzen elke maand voorkomen dat. Gaat dat mis, dan waarschuwt de wekelijkse controle al na 40 dagen. Staat alles eenmaal uit, dan komt er van ons geen issue meer.
- **Verandert het adres van de site?** Pas dan `SITE_URL` aan in `.github/workflows/monitor.yml`.

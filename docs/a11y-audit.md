# Toegankelijkheid: uitslag per regel (WCAG 2.2, niveau A en AA)

Concept – laten controleren. Getest op 22 december 2026, op alle pagina's en op de rekentool met en zonder uitkomst.

- **Voldoet:** 35 regels
- **Nog met de hand te testen:** 4 regels, de automatische controles slagen ([zo test je dat](a11y-manual-test.md))
- **Niet van toepassing:** 16 regels
- **Voldoet niet:** 0 regels

"Automatisch getest" betekent: een browsertest controleert het bij elke wijziging (`e2e/wcag.spec.ts`, `e2e/pages.spec.ts`, `e2e/calculator.spec.ts`). "Code nagekeken" betekent: gelezen, niet gemeten.

Regel 4.1.1 bestaat niet meer in WCAG 2.2.

| Regel | Niveau | Naam | Uitslag | Uitleg |
|---|---|---|---|---|
| 1.1.1 | A | Niet-tekstuele content | voldoet | De grafiek heeft een beschrijving en een tabel met dezelfde cijfers; verder geen plaatjes. Automatisch getest (axe). |
| 1.2.1 | A | Alleen audio of video | n.v.t. | Geen audio of video. |
| 1.2.2 | A | Ondertitels | n.v.t. | Geen video. |
| 1.2.3 | A | Audiodescriptie of alternatief | n.v.t. | Geen video. |
| 1.2.4 | AA | Ondertitels live | n.v.t. | Geen video. |
| 1.2.5 | AA | Audiodescriptie | n.v.t. | Geen video. |
| 1.3.1 | A | Info en relaties | voldoet | Koppen zonder sprongen, lijsten, tabellen met koppen, labels en fieldsets. Automatisch getest (axe, koppen) en code nagekeken. |
| 1.3.2 | A | Betekenisvolle volgorde | voldoet | De volgorde in de code is de volgorde op het scherm. Code nagekeken. |
| 1.3.3 | A | Zintuiglijke eigenschappen | voldoet | Teksten verwijzen naar namen van knoppen, niet naar kleur of plek alleen. Code nagekeken. |
| 1.3.4 | AA | Weergavestand | voldoet | Staand en liggend werken; na draaien past de grafiek zich aan. Automatisch getest (320 bij 640 en 640 bij 320). |
| 1.3.5 | AA | Doel van invoer | n.v.t. | We vragen geen persoonlijke gegevens. |
| 1.4.1 | A | Gebruik van kleur | voldoet | Links zijn onderstreept, fouten staan in tekst, de lijnen in de grafiek verschillen ook in dikte en streepjes. Code nagekeken. |
| 1.4.2 | A | Geluid | n.v.t. | Geen geluid. |
| 1.4.3 | AA | Contrast | voldoet | Minstens 7:1 in licht en donker. Automatisch getest (axe, elke pagina). |
| 1.4.4 | AA | Tekst vergroten | voldoet | 200% zonder verlies. Automatisch getest. |
| 1.4.5 | AA | Afbeeldingen van tekst | voldoet | Geen afbeeldingen van tekst. Code nagekeken. |
| 1.4.10 | AA | Reflow | nog met de hand te testen | 320 px zonder zijwaarts scrollen; alleen brede tabellen scrollen in hun eigen vak. Automatisch getest. 400% zoom op een echt scherm: **nog met de hand te testen**. |
| 1.4.11 | AA | Contrast van onderdelen | nog met de hand te testen | Randen, focusrand en grafieklijnen gebruiken de tekstkleur of accentkleur. Code nagekeken. Hoog contrast in Windows: **nog met de hand te testen**. |
| 1.4.12 | AA | Tekstafstand | voldoet | Niets valt weg bij ruimere tekst. Automatisch getest. |
| 1.4.13 | AA | Content bij hover of focus | n.v.t. | Er verschijnt niets bij hover; de waarden onder de grafiek staan al in de tabel. |
| 2.1.1 | A | Toetsenbord | nog met de hand te testen | Formulier, uitklapdelen en bestand kiezen werken met het toetsenbord. Automatisch getest (Chromium, Firefox). Hele route: **nog met de hand te testen**. |
| 2.1.2 | A | Geen toetsenbordval | voldoet | De Tab-toets komt overal langs en eruit. Automatisch getest. |
| 2.1.4 | A | Sneltoetsen | n.v.t. | Geen eigen sneltoetsen. |
| 2.2.1 | A | Timing | n.v.t. | Geen tijdslimieten. |
| 2.2.2 | A | Pauzeren, stoppen | n.v.t. | Niets beweegt vanzelf. |
| 2.3.1 | A | Flitsen | n.v.t. | Niets flitst. |
| 2.4.1 | A | Blokken omzeilen | voldoet | "Ga naar inhoud" als eerste link, landmarks en koppen. Automatisch getest. |
| 2.4.2 | A | Paginatitel | voldoet | Elke pagina heeft een eigen titel. Automatisch getest. |
| 2.4.3 | A | Focusvolgorde | voldoet | Na een fout gaat de focus naar het eerste foute veld. Automatisch getest en code nagekeken. |
| 2.4.4 | A | Linkdoel | voldoet | Linkteksten zeggen waar ze heen gaan. Code nagekeken. |
| 2.4.5 | AA | Meerdere manieren | voldoet | Menu bovenaan en een lijst met alle overige pagina's onderaan elke pagina. Automatisch getest. |
| 2.4.6 | AA | Koppen en labels | voldoet | Code nagekeken. |
| 2.4.7 | AA | Focus zichtbaar | voldoet | Rand van 3 px bij elk onderdeel. Automatisch getest (elke Tab-stop). |
| 2.4.11 | AA | Focus niet bedekt | voldoet | Er staat niets vast op het scherm. Automatisch getest (elke Tab-stop). |
| 2.5.1 | A | Aanwijzergebaren | n.v.t. | Geen gebaren nodig. |
| 2.5.2 | A | Aanwijzer annuleren | voldoet | Gewone knoppen en links. Code nagekeken. |
| 2.5.3 | A | Label in naam | voldoet | De zichtbare tekst is de naam. Automatisch getest (axe). |
| 2.5.4 | A | Beweging | n.v.t. | Het apparaat bewegen doet niets. |
| 2.5.7 | AA | Slepen | voldoet | Slepen hoeft nooit: een bestand kies je met een knop. Code nagekeken. |
| 2.5.8 | AA | Grootte van doelen | voldoet | Minstens 44 bij 44 px, meer dan de 24 die AA vraagt. Automatisch getest. |
| 3.1.1 | A | Taal van de pagina | voldoet | `lang="nl"`. Automatisch getest (axe). |
| 3.1.2 | AA | Taal van onderdelen | voldoet | Alleen losse Engelse namen en vaktermen. Code nagekeken. |
| 3.2.1 | A | Bij focus | voldoet | Focus verandert niets. Code nagekeken. |
| 3.2.2 | A | Bij invoer | voldoet | Pas na een klik op Bereken komt er een uitkomst. Een andere keuze bovenaan het formulier wisselt alleen de velden eronder. Code nagekeken. |
| 3.2.3 | AA | Consistente navigatie | voldoet | Zelfde menu op elke pagina. Automatisch getest. |
| 3.2.4 | AA | Consistente identificatie | voldoet | Code nagekeken. |
| 3.2.6 | A | Consistente hulp | voldoet | Contactgegevens staan op elke pagina op dezelfde plek. Code nagekeken. |
| 3.3.1 | A | Foutidentificatie | voldoet | Elke fout staat in tekst bij het veld en in een lijst. Automatisch getest. |
| 3.3.2 | A | Labels of instructies | voldoet | Elk veld heeft een zichtbaar label, een uitleg met voorbeeld en een eenheid. Automatisch getest en code nagekeken. |
| 3.3.3 | AA | Foutsuggestie | voldoet | De melding zegt wat je moet invullen. Code nagekeken. |
| 3.3.4 | AA | Foutpreventie | n.v.t. | Geen contract, betaling of verzending. |
| 3.3.7 | A | Overbodige invoer | voldoet | Je vult elk getal één keer in. Code nagekeken. |
| 3.3.8 | AA | Toegankelijke authenticatie | n.v.t. | Geen inlog. |
| 4.1.2 | A | Naam, rol, waarde | voldoet | Gewone HTML-onderdelen. Automatisch getest (axe). |
| 4.1.3 | AA | Statusberichten | nog met de hand te testen | De uitkomst en meldingen staan in een live region. Automatisch getest. Wat een schermlezer echt zegt: **nog met de hand te testen**. |

## Extra: regels van niveau AAA die we ook willen halen

| Regel | Naam | Uitslag | Uitleg |
|---|---|---|---|
| 1.4.6 | Contrast 7:1 | voldoet | Elke pagina, licht en donker. Automatisch getest. |
| 2.2.3 | Geen timing | voldoet | Er zijn geen tijdslimieten. |
| 2.4.9 | Linkdoel, alleen de link | voldoet | Code nagekeken. |
| 2.5.5 | Doelen van 44 bij 44 px | voldoet | Links midden in een zin zijn uitgezonderd. Automatisch getest. |
| 3.3.5 | Hulp bij formulieren | voldoet | Elk veld heeft uitleg; de meeste met een voorbeeld. Code nagekeken. |

## Gevonden en opgelost bij deze controle

1. Na het draaien van een telefoon werd de pagina breder dan het scherm, omdat de grafiek zijn oude breedte hield.
2. Een schermlezer las de eenheid (kWh, €) achter een veld niet voor.
3. Sommige links, vinkjes en keuzerondjes waren lager dan 44 px.
4. Met extra grote tekst werd de pagina op een telefoon breder dan het scherm, door lange woorden, eenheden en de tabel per uur.

# Toegankelijkheid met de hand testen

Concept – laten controleren. Elk deel duurt ongeveer 15 minuten. Begin bovenaan: deel 1 tot en met 4 kunnen op je eigen Windows-pc. Schrijf bij elk vinkje dat niet lukt op wat er gebeurde, in de tabel onderaan.

Gebruik steeds deze getallen op `/bereken`: normaal tarief 1600, daltarief 1100, teruggeleverd 3200, panelen 4,5.

## 1. Alleen het toetsenbord

Leg je muis weg. Tab = verder, Shift+Tab = terug, Enter = link of knop, spatie = vinkje of uitklappen, pijltjes = keuzerondje of keuzelijst.

- [ ] Open de homepage en druk op Tab. "Ga naar inhoud" verschijnt. Enter brengt je voorbij het menu.
- [ ] Je ziet steeds een duidelijke rand om het onderdeel waar je bent.
- [ ] Ga naar Bereken en vul de getallen in. Druk op Enter op de knop Bereken. De uitkomst verschijnt.
- [ ] Maak "Teruggeleverd" leeg en klik weer op Bereken. Je springt naar het veld met de fout.
- [ ] Je kunt alle uitklapdelen openen en sluiten.
- [ ] Kies "Bestand van mijn slimme meter". Je kunt de knop om een bestand te kiezen openen en weer sluiten met Escape.
- [ ] Je komt nergens vast te zitten.

## 2. Terug naar je invoer

Doe dit in Chrome of Edge, in Firefox en als het kan op een telefoon.

- [ ] Vul de getallen in en klik op Bereken.
- [ ] Klik op "Eerst je contract checken" en ga terug met de terugknop van de browser.
- [ ] Je getallen en de uitkomst staan er nog.

Deze test is extra belangrijk: onze automatische tests kunnen dit niet nadoen.

## 3. 400% zoom

- [ ] Maak het venster zo groot als je scherm en druk op Ctrl en + tot 400%.
- [ ] Bekijk elke pagina. Je hoeft niet zijwaarts te scrollen, behalve binnen een brede tabel.
- [ ] Er valt geen tekst weg en niets staat over elkaar heen.
- [ ] Doe een berekening. De uitkomst is goed te lezen.

Terug naar normaal: Ctrl en 0.

## 4. Hoog contrast in Windows

- [ ] Ga naar Instellingen → Toegankelijkheid → Contrastthema's. Kies een thema en klik op Toepassen.
- [ ] Doe een berekening. Je ziet alle velden, vinkjes, knoppen en de rand om het onderdeel waar je bent.
- [ ] Er is geen grafiek. De tabel staat al open.

Zet het thema daarna weer op Geen.

## 5. NVDA met Firefox

NVDA is een gratis schermlezer: [nvaccess.org](https://www.nvaccess.org/). Insert+spatie wisselt tussen lezen en typen, H gaat naar de volgende kop, Ctrl stopt het praten, Insert+Q sluit NVDA.

- [ ] Druk een paar keer op H op de homepage. De koppen vertellen waar de pagina over gaat.
- [ ] Ga op `/bereken` met Tab langs de velden. Je hoort per veld de naam, de uitleg en de eenheid, zoals kWh.
- [ ] Klik op Bereken. Je hoort het advies vanzelf, zonder dat je ernaartoe gaat.
- [ ] Maak een veld leeg en klik op Bereken. Je hoort wat er mis is.
- [ ] De tabel onder de grafiek leest per cel voor bij welk uur het getal hoort.

## 6. VoiceOver op iPhone of iPad

Aanzetten: Instellingen → Toegankelijkheid → VoiceOver. Vegen = volgende onderdeel, twee keer tikken = kiezen.

- [ ] Veeg door `/bereken`. Elk veld heeft een duidelijke naam.
- [ ] Vul de getallen in en kies Bereken. Je hoort het advies.
- [ ] Draai je telefoon na de uitkomst. Alles past weer op het scherm.

## 7. VoiceOver met Safari op een Mac

Cmd+F5 zet VoiceOver aan en uit. Ctrl+Option+pijl naar rechts = volgende onderdeel.

- [ ] Dezelfde stappen als bij NVDA.

## 8. TalkBack op Android

Aanzetten: Instellingen → Toegankelijkheid → TalkBack. Vegen = volgende onderdeel, twee keer tikken = kiezen.

- [ ] Dezelfde stappen als bij de iPhone.

## Uitslag

Werk na een test ook `docs/a11y-audit.md` en de pagina Toegankelijkheid bij.

| Datum | Deel | Apparaat en browser | Gelukt? | Wat ging er mis? |
|---|---|---|---|---|
| | | | | |

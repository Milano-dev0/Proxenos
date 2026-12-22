# Plannen voor later

Concept – laten controleren. Deze onderdelen zijn nog niet gebouwd. De volgorde ligt niet vast.

## Check voor negatieve prijzen

**Voor wie?** Mensen met zonnepanelen die een dynamisch contract hebben of overwegen. Alleen zij zien dit.

**Wat krijg je te zien?** Soms is de stroomprijs lager dan nul. Dan betaal je om stroom terug te leveren. De check laat zien wat dat per jaar kost, en of het loont om je omvormer dan even te beperken.

**Zo past het in de code**
- De prijzen per kwartier zijn er al (`public/data/prices-p*.json`). De rekenkern krijgt een extra optie: teruglevering is nul in kwartieren waarin terugleveren geld kost.
- Uitleg per merk omvormer komt in `src/content/inverters/<merk>.md`, met een bron en de datum van controle. Iedereen kan een merk toevoegen met een pull request.

**Eerst uitzoeken:** welke omvormers dit kunnen, en of het gevolgen heeft voor de garantie.

**Doen we niet:** omvormers aansturen.

## Ons model vergelijken met echte huishoudens

**Voor wie?** Iedereen die wil weten of onze uitkomsten kloppen.

**Wat krijg je te zien?** Een stuk op "Hoe wij werken": waar komen we overeen met een echte proef, waar niet, en waarom? We denken aan de proef met thuisbatterijen van Vereniging Eigen Huis.

**Zo past het in de code**
- Een test rekent vergelijkbare huishoudens door met `run()` en zet onze uitkomst naast de gepubliceerde cijfers.
- De pagina toont dezelfde tabel. Zo kan de tekst niet afwijken van de test.

**Eerst uitzoeken:** welke cijfers gepubliceerd zijn en of we ze mogen overnemen.

**Doen we niet:** gegevens van losse huishoudens gebruiken. Alleen gepubliceerde gemiddelden.

## Jaarlijkse herinnering zonder e-mail

**Voor wie?** Mensen die volgend jaar opnieuw willen rekenen, met hun nieuwe jaarafrekening.

**Wat krijg je te zien?** Een knop bij de uitkomst. Je kiest de maand van je jaarafrekening. Je browser maakt een agendabestand (`.ics`) met een link naar de site.

**Zo past het in de code**
- Eén functie die de tekst van het bestand maakt, met een test. De knop maakt het bestand op je apparaat.
- Er gaat niets naar een server en we bewaren niets. In het bestand staan geen ingevulde getallen.
- De knop werkt met het toetsenbord en een schermlezer.

**Eerst uitzoeken:** hoe iPhones en oudere Android-telefoons zo'n bestand openen.

**Doen we niet:** e-mails of meldingen sturen.

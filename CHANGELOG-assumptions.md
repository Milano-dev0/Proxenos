# Wijzigingen in onze aannames

Elke aanname waarmee Proxenos rekent, met de datum, de oude waarde, de nieuwe waarde en de bron. De nieuwste staat
bovenaan. Een streepje bij "Oud" betekent: met deze waarde zijn we begonnen. De pagina "Hoe wij werken" laat de
wijzigingen uit deze tabel zien. Een test controleert dat elke waarde met een bron in `src/config/tariffs-2027.ts` hier staat, behalve de lijst met feestdagen.

| Datum | Aanname | Oud | Nieuw | Bron |
|---|---|---|---|---|
| 2026-12-22 | Verbruiksprofiel | standaardprofiel van Het Normo | dagritme van 194 huishoudens (TU Delft) en verbruik per maand van het CBS | https://data.4tu.nl/datasets/ae26f394-bdd7-4610-b229-a6cae0013456 |
| 2026-12-08 | Terugleverkosten | – | tussen € 0,00 en € 0,10 per kWh | https://www.consumentenbond.nl/zonnepanelen/terugleverkosten |
| 2026-12-08 | Energiebelasting | – | € 0,088 per kWh, zonder btw | https://www.belastingdienst.nl/wps/wcm/connect/bldcontentnl/belastingdienst/zakelijk/overige_belastingen/belastingen_op_milieugrondslag/energiebelasting/ |
| 2026-12-08 | Opslag bij een dynamisch contract | – | € 0,02 per kWh, zonder btw | https://www.keuze.nl/beste-keuze/energie-tegen-inkoopprijs-vergelijken |
| 2026-12-08 | Terugleverkosten bij een dynamisch contract | – | € 0,015 per kWh | https://www.energievergelijk.nl/dynamisch-energiecontract/prijzen |
| 2026-12-08 | Vaste kosten van een dynamisch contract | – | € 72 per jaar | https://www.overstappen.nl/energie/energiecontract/dynamisch-energiecontract/ |
| 2026-12-08 | Prijs van een batterij van 5 kWh | – | tussen € 3.000 en € 4.500 | https://www.consumentenbond.nl/zonnepanelen/accu-zonnepanelen |
| 2026-12-08 | Prijs van een batterij van 10 kWh | – | tussen € 5.000 en € 8.000 | https://www.consumentenbond.nl/zonnepanelen/accu-zonnepanelen |
| 2026-12-08 | Rendement van de batterij | – | tussen 85 en 92 % | https://www.rvo.nl/files/file/2025-05/Rapport%20Onderzoek%20naar%20verdienmodellen%20marktomvang%20en%20systeemimpact%20voor%20thuisbatterijen%20en%20buurtbatterijen.pdf |
| 2026-12-08 | Levensduur van de batterij | – | tussen 10 en 15 jaar | https://id.nl/energie-en-klimaat/elektriciteit/zonnepanelen/wat-is-de-terugverdientijd-van-een-thuisbatterij |
| 2026-12-08 | Prijsdaling van batterijen | – | 8 % per jaar | https://www.berenschot.nl/media/3bvn1v3s/berenschotrapport_74239_een-gebalanceerd-verhaal-over-thuisbatterijen.pdf |
| 2026-12-08 | Verbruik per wasbeurt | – | 0,9 kWh | https://www.milieucentraal.nl/energie-besparen/apparaten-in-huis/wasmachine/ |
| 2026-12-08 | Verbruik per vaatwasbeurt | – | 1,0 kWh | https://www.milieucentraal.nl/energie-besparen/apparaten-in-huis/vaatwasser/ |
| 2026-12-08 | Btw op stroom | – | 21 % | https://www.belastingdienst.nl/wps/wcm/connect/bldcontentnl/belastingdienst/zakelijk/btw/tarieven_en_vrijstellingen/ |
| 2026-12-08 | Vermindering energiebelasting per jaar | – | € 628,69 | https://www.belastingdienst.nl/wps/wcm/connect/bldcontentnl/belastingdienst/zakelijk/overige_belastingen/belastingen_op_milieugrondslag/energiebelasting/ |
| 2026-12-08 | Terugleververgoeding: deel van de kale stroomprijs | – | 50 % | https://www.rijksoverheid.nl/onderwerpen/energie-thuis/salderingsregeling |
| 2026-12-08 | Stroomprijs normaal tarief (vast contract) | – | € 0,27 per kWh | https://www.overstappen.nl/energie/energieprijzen/ |
| 2026-12-08 | Stroomprijs daltarief (vast contract) | – | € 0,25 per kWh | https://www.overstappen.nl/energie/energieprijzen/ |
| 2026-12-08 | Terugleververgoeding (vast contract) | – | € 0,06 per kWh | https://www.energievergelijk.nl/nieuws/terugleververgoeding-stijgt-in-2027-maar-je-houdt-er-bijna-niets-aan-over |
| 2026-12-08 | Vaste leveringskosten (vast contract) | – | € 90 per jaar | https://www.overstappen.nl/energie/energieprijzen/ |
| 2026-12-08 | Vermogen van een batterij van 5 kWh | – | 2,5 kW | https://www.consumentenbond.nl/zonnepanelen/thuisaccu |
| 2026-12-08 | Vermogen van een batterij van 10 kWh | – | 5,0 kW | https://www.consumentenbond.nl/zonnepanelen/thuisaccu |
| 2026-12-08 | Verschil dat we te klein vinden voor een advies | – | minder dan € 25 per jaar | eigen keuze |
| 2026-12-08 | Daltarief bij Liander | – | 23:00-07:00, weekend en feestdagen | https://selectra.nl/energie/vergelijken/daltarief |
| 2026-12-08 | Daltarief bij Stedin | – | 23:00-07:00, weekend en feestdagen | https://selectra.nl/energie/vergelijken/daltarief |
| 2026-12-08 | Daltarief bij Enexis | – | 21:00-07:00, weekend en feestdagen | https://selectra.nl/energie/vergelijken/daltarief |
| 2026-12-08 | Daltarief bij Westland Infra | – | 23:00-07:00, weekend en feestdagen | https://selectra.nl/energie/vergelijken/daltarief |
| 2026-12-08 | Daltarief bij Coteq | – | 23:00-07:00, weekend en feestdagen | https://selectra.nl/energie/vergelijken/daltarief |
| 2026-12-08 | Daltarief bij RENDO | – | 23:00-07:00, weekend en feestdagen | https://selectra.nl/energie/vergelijken/daltarief |
| 2026-12-08 | Verbruiksprofiel | – | standaardprofiel van Het Normo | https://github.com/Milano-dev0/Proxenos/blob/main/docs/third-party.md |

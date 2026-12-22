// SPDX-License-Identifier: AGPL-3.0-or-later
// What to look up in an energy contract before switching. Never stronger than the source says; legal rules never from
// memory. Read the source again before changing a text or a date. All texts are concept (B1) — laten controleren.

type Source = { name: string; url: string; checkedOn: string };

const CHECKED = '2026-12-22';
const ACM_FEED_IN: Source = { name: 'ACM ConsuWijzer: salderen en terugleveren', url: 'https://consument.acm.nl/elektriciteit-en-gas/duurzame-energie/wat-is-salderen', checkedOn: CHECKED };
const ACM_CANCEL: Source = {
  name: 'ACM ConsuWijzer: energiecontract opzeggen',
  url: 'https://consument.acm.nl/elektriciteit-en-gas/overstappen-vergelijken-en-verhuizen/energiecontract-opzeggen-alles-over-opzegvergoeding-en-opzegtermijn',
  checkedOn: CHECKED,
};
const CONSUMENTENBOND: Source = { name: 'Consumentenbond: de salderingsregeling na 2027', url: 'https://www.consumentenbond.nl/energie-vergelijken/blijft-de-salderingsregeling-toch-bestaan', checkedOn: CHECKED };
const RIJKSOVERHEID: Source = {
  name: 'Rijksoverheid: salderingsregeling stopt in 2027',
  url: 'https://www.rijksoverheid.nl/themas/klimaat-milieu-en-natuur/energie-thuis/salderingsregeling',
  checkedOn: CHECKED,
};

export const CONTRACT_POINTS: { id: string; title: string; text: string[]; sources: Source[] }[] = [
  {
    id: 'salderen',
    title: 'Staat er iets over salderen?',
    text: [
      'De wettelijke regeling stopt op 1 januari 2027. Je leverancier kan die datum niet uitstellen. Loopt je contract door in 2027? Dan kan het zijn dat je volgens je contract nog wel recht hebt op salderen. Dat hangt af van de precieze voorwaarden. Dat het woord salderen in je contract staat, geeft geen zekerheid.',
      'Vraag je leverancier schriftelijk, bijvoorbeeld per e-mail, welke afspraken vanaf 2027 voor jou gelden. Bewaar het antwoord.',
      'Vanaf 2027 betaal je hoe dan ook energiebelasting en btw over alle stroom die je van het net haalt. Ook als je leverancier nog stroom wegstreept.',
    ],
    sources: [ACM_FEED_IN, CONSUMENTENBOND],
  },
  {
    id: 'soort',
    title: 'Is je tarief vast, variabel of dynamisch, en tot wanneer?',
    text: [
      'Vast: je leverancier mag je vergoeding voor teruggeleverde stroom niet veranderen.',
      'Variabel: dat mag wel, maar alleen als het duidelijk in je contract of in de voorwaarden staat. Je hoort het minstens 1 maand van tevoren.',
      'Dynamisch: je vergoeding gaat mee met de stroomprijs van dat moment.',
      'Schrijf ook de einddatum op. Die heb je nodig als je wilt overstappen.',
    ],
    sources: [ACM_FEED_IN],
  },
  {
    id: 'terugleveren',
    title: 'Wat krijg je en wat betaal je voor terugleveren?',
    text: [
      'Zoek twee bedragen op die vanaf 2027 gelden: de vergoeding voor stroom die je teruglevert en de kosten die je daarvoor betaalt. Die kosten zijn een vast bedrag of een bedrag per kWh.',
      'Tot 2030 is de vergoeding minstens de helft van je stroomtarief zonder belastingen. De kosten gaan daar nog af. Zijn de kosten hoger dan de vergoeding? Dan kost terugleveren je geld.',
      'Vraag je een nieuw contract aan? Vanaf 2027 moet een leverancier bij het aanbod uitleggen hoe hij de kosten berekent.',
    ],
    sources: [RIJKSOVERHEID, ACM_FEED_IN],
  },
  {
    id: 'voorwaarden',
    title: 'Verandert je leverancier de voorwaarden?',
    text: [
      'Loopt je contract door in 2027? Dan mag je leverancier de voorwaarden alleen veranderen als in je huidige voorwaarden duidelijk staat waarom dat mag. Doet hij dat? Dan mag je gratis overstappen naar een andere leverancier.',
    ],
    sources: [ACM_FEED_IN],
  },
  {
    id: 'overstappen',
    title: 'Wat kost het om nu over te stappen?',
    text: [
      'Heb je een variabel of dynamisch contract? Dan betaal je geen opzegvergoeding.',
      'Stop je eerder met een vast contract? Dan betaal je vaak wel een opzegvergoeding, ook als je zonnepanelen hebt. Het bedrag is gelijk aan het verlies van je leverancier. Is energie duurder geworden sinds je contract begon? Dan betaal je niets.',
      'Heb je stroom en gas samen in één contract? Dan zeg je ze allebei op. Je kunt dan ook voor allebei een opzegvergoeding betalen.',
      'Kreeg je een welkomstbonus? Die moet je soms terugbetalen als je opzegt binnen 6 maanden na de start van je contract. Dit kan bij elk soort contract.',
      'Vraag je leverancier daarom eerst wat je moet betalen. Zijn berekening van de opzegvergoeding blijft 2 maanden geldig. De opzegtermijn is maximaal 1 maand. Je nieuwe leverancier regelt de overstap.',
    ],
    sources: [ACM_CANCEL],
  },
];

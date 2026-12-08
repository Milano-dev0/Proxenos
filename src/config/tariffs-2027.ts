// SPDX-License-Identifier: AGPL-3.0-or-later
// Every assumption the engine uses for 2027, with its source and the date we checked it.
// Values marked `verify: true` (and a TODO comment on the same line) are not confirmed from an official source yet;
// the user checks that list at the end of each milestone. Changes here are never auto-merged.
// Amounts are in euros; per-kWh amounts on a fixed contract are as printed on the bill (incl. energy tax and VAT).

export type Sourced<T> = { value: T; sourceUrl: string; checkedOn: string; verify?: true };
type Range = { low: number; high: number };

const CHECKED = '2026-12-08';

export const TAX = {
  // Belastingplan 2027 (Tweede Kamer 12 Nov 2026); Eerste Kamer vote pending. First 10,000 kWh, excl. VAT.
  energyTaxPerKwh: { value: 0.088, sourceUrl: 'https://www.belastingdienst.nl/wps/wcm/connect/bldcontentnl/belastingdienst/zakelijk/overige_belastingen/belastingen_op_milieugrondslag/energiebelasting/', checkedOn: CHECKED, verify: true }, // TODO: verify
  vat: { value: 0.21, sourceUrl: 'https://www.belastingdienst.nl/wps/wcm/connect/bldcontentnl/belastingdienst/zakelijk/btw/tarieven_en_vrijstellingen/', checkedOn: CHECKED },
  // Belastingvermindering per connection, incl. VAT (519.58 excl.). The same for every option, so it never changes a saving.
  taxRefundPerYear: { value: 628.69, sourceUrl: 'https://www.belastingdienst.nl/wps/wcm/connect/bldcontentnl/belastingdienst/zakelijk/overige_belastingen/belastingen_op_milieugrondslag/energiebelasting/', checkedOn: CHECKED, verify: true }, // TODO: verify
  // From 2027 until 2030 the feed-in compensation is at least 50% of the bare supply tariff.
  minFeedInShare: { value: 0.5, sourceUrl: 'https://www.rijksoverheid.nl/onderwerpen/energie-thuis/salderingsregeling', checkedOn: CHECKED },
} satisfies Record<string, Sourced<number>>;

/** A typical fixed contract, used until the user enters their own. */
export const FIXED_DEFAULT = {
  normalPerKwh: { value: 0.27, sourceUrl: 'https://www.overstappen.nl/energie/energieprijzen/', checkedOn: CHECKED, verify: true }, // TODO: verify
  dalPerKwh: { value: 0.25, sourceUrl: 'https://www.overstappen.nl/energie/energieprijzen/', checkedOn: CHECKED, verify: true }, // TODO: verify
  feedInPerKwh: { value: 0.06, sourceUrl: 'https://www.energievergelijk.nl/nieuws/terugleververgoeding-stijgt-in-2027-maar-je-houdt-er-bijna-niets-aan-over', checkedOn: CHECKED, verify: true }, // TODO: verify
  fixedPerYear: { value: 90, sourceUrl: 'https://www.overstappen.nl/energie/energieprijzen/', checkedOn: CHECKED, verify: true }, // TODO: verify
} satisfies Record<string, Sourced<number>>;

/** Feed-in costs per kWh incl. VAT: from none (e.g. ANWB) to the dearer large suppliers. */
export const FEED_IN_COST: Sourced<Range> = { value: { low: 0, high: 0.1 }, sourceUrl: 'https://www.consumentenbond.nl/zonnepanelen/terugleverkosten', checkedOn: CHECKED, verify: true }; // TODO: verify

/** A typical dynamic contract: spot + markup + energy tax, plus VAT; export = spot - fee. */
export const DYNAMIC_DEFAULT = {
  markupPerKwh: { value: 0.02, sourceUrl: 'https://www.keuze.nl/beste-keuze/energie-tegen-inkoopprijs-vergelijken', checkedOn: CHECKED, verify: true }, // TODO: verify
  feedInFeePerKwh: { value: 0.015, sourceUrl: 'https://www.energievergelijk.nl/dynamisch-energiecontract/prijzen', checkedOn: CHECKED, verify: true }, // TODO: verify
  fixedPerYear: { value: 72, sourceUrl: 'https://www.overstappen.nl/energie/energiecontract/dynamisch-energiecontract/', checkedOn: CHECKED, verify: true }, // TODO: verify
} satisfies Record<string, Sourced<number>>;

export const BATTERY = {
  sizes: {
    5: { powerKw: { value: 2.5, sourceUrl: 'https://www.consumentenbond.nl/zonnepanelen/thuisaccu', checkedOn: CHECKED, verify: true } }, // TODO: verify
    10: { powerKw: { value: 5, sourceUrl: 'https://www.consumentenbond.nl/zonnepanelen/thuisaccu', checkedOn: CHECKED, verify: true } }, // TODO: verify
  },
  // Purchase price incl. installation and VAT.
  price: {
    5: { value: { low: 3000, high: 4500 }, sourceUrl: 'https://www.consumentenbond.nl/zonnepanelen/accu-zonnepanelen', checkedOn: CHECKED, verify: true }, // TODO: verify
    10: { value: { low: 5000, high: 8000 }, sourceUrl: 'https://www.consumentenbond.nl/zonnepanelen/accu-zonnepanelen', checkedOn: CHECKED, verify: true }, // TODO: verify
  },
  lifetimeYears: { value: { low: 10, high: 15 }, sourceUrl: 'https://id.nl/energie-en-klimaat/elektriciteit/zonnepanelen/wat-is-de-terugverdientijd-van-een-thuisbatterij', checkedOn: CHECKED, verify: true }, // TODO: verify
  roundTrip: { value: { low: 0.85, high: 0.92 }, sourceUrl: 'https://www.rvo.nl/files/file/2025-05/Rapport%20Onderzoek%20naar%20verdienmodellen%20marktomvang%20en%20systeemimpact%20voor%20thuisbatterijen%20en%20buurtbatterijen.pdf', checkedOn: CHECKED, verify: true }, // TODO: verify
  // Expected price drop over one year of waiting (share of the purchase price).
  priceDrop: { value: 0.08, sourceUrl: 'https://www.berenschot.nl/media/3bvn1v3s/berenschotrapport_74239_een-gebalanceerd-verhaal-over-thuisbatterijen.pdf', checkedOn: CHECKED, verify: true }, // TODO: verify
};

/** Off-peak windows; both include weekends and public holidays all day. */
export const DAL_PRESETS = {
  nacht: { startMin: 23 * 60, endMin: 7 * 60, weekends: true },
  avond: { startMin: 21 * 60, endMin: 7 * 60, weekends: true },
};

/** Public holidays in 2027 when dal applies all day: [month, day]. Easter 2027 is 28 March. */
export const HOLIDAYS_2027: Sourced<[number, number][]> = {
  value: [[1, 1], [3, 29], [4, 27], [5, 6], [5, 17], [12, 25], [12, 26]],
  sourceUrl: 'https://www.rijksoverheid.nl/onderwerpen/arbeidsovereenkomst-en-cao/vraag-en-antwoord/officiele-feestdagen',
  checkedOn: CHECKED,
};

export const GRID_OPERATORS: { id: string; name: string; dal: keyof typeof DAL_PRESETS; holidays: boolean; source: Sourced<string> }[] = [
  { id: 'liander', name: 'Liander', dal: 'nacht', holidays: true, source: { value: 'dal 23:00-07:00, weekend en feestdagen', sourceUrl: 'https://selectra.nl/energie/vergelijken/daltarief', checkedOn: CHECKED, verify: true } }, // TODO: verify
  { id: 'stedin', name: 'Stedin', dal: 'nacht', holidays: true, source: { value: 'dal 23:00-07:00, weekend en feestdagen', sourceUrl: 'https://selectra.nl/energie/vergelijken/daltarief', checkedOn: CHECKED, verify: true } }, // TODO: verify
  { id: 'enexis', name: 'Enexis', dal: 'avond', holidays: true, source: { value: 'dal 21:00-07:00, weekend en feestdagen', sourceUrl: 'https://selectra.nl/energie/vergelijken/daltarief', checkedOn: CHECKED, verify: true } }, // TODO: verify
  { id: 'westland', name: 'Westland Infra', dal: 'nacht', holidays: true, source: { value: 'dal 23:00-07:00, weekend en feestdagen', sourceUrl: 'https://selectra.nl/energie/vergelijken/daltarief', checkedOn: CHECKED, verify: true } }, // TODO: verify
  { id: 'coteq', name: 'Coteq', dal: 'nacht', holidays: true, source: { value: 'dal 23:00-07:00, weekend en feestdagen', sourceUrl: 'https://selectra.nl/energie/vergelijken/daltarief', checkedOn: CHECKED, verify: true } }, // TODO: verify
  { id: 'rendo', name: 'RENDO', dal: 'nacht', holidays: true, source: { value: 'dal 23:00-07:00, weekend en feestdagen', sourceUrl: 'https://selectra.nl/energie/vergelijken/daltarief', checkedOn: CHECKED, verify: true } }, // TODO: verify
];

/** Energy per cycle for flexible appliances. */
export const FLEX_DEFAULT = {
  washKwh: { value: 0.9, sourceUrl: 'https://www.milieucentraal.nl/energie-besparen/apparaten-in-huis/wasmachine/', checkedOn: CHECKED, verify: true }, // TODO: verify
  dishKwh: { value: 1.0, sourceUrl: 'https://www.milieucentraal.nl/energie-besparen/apparaten-in-huis/vaatwasser/', checkedOn: CHECKED, verify: true }, // TODO: verify
} satisfies Record<string, Sourced<number>>;

/** Shifting moves load out of the evening into the daytime of the same day (design §5.4). Our own choice. */
export const SHIFT_WINDOWS = { fromMin: 19 * 60, toMin: 22 * 60, dayStartMin: 7 * 60, dayEndMin: 19 * 60 };

/** Plausibility check for the model (a test, not shown in the UI). */
export const PLAUSIBILITY = {
  selfUseNoStorage: { value: 0.3, sourceUrl: 'https://www.milieucentraal.nl/energie-besparen/zonnepanelen/', checkedOn: CHECKED, verify: true }, // TODO: verify
  selfUseWithStorage: { value: 0.6, sourceUrl: 'https://www.milieucentraal.nl/energie-besparen/zonnepanelen/', checkedOn: CHECKED, verify: true }, // TODO: verify
} satisfies Record<string, Sourced<number>>;

/** Differences under this many euros a year count as a tie in the verdict. Our own choice, explained on /open. */
export const TIE_THRESHOLD: Sourced<number> = { value: 25, sourceUrl: '/open', checkedOn: CHECKED };

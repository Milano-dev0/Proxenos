# Third-party data and code

Proxenos code is AGPL-3.0-or-later and its texts are CC BY 4.0, but the data
and libraries below keep their own terms. This page records those terms, what
we may do with each source, how we credit it, and the clock its timestamps use.
Every file in `public/data/` names its source, licence and credit in its own
header. A test (`tests/data.test.ts`) checks that each of those sources is
listed here.

Checked on 2026-12-08.

## Data

| Source | What we use | Licence (quoted) | Redistribute? | Credit | Native clock | File |
|---|---|---|---|---|---|---|
| **energy-charts.info** (Fraunhofer ISE), data from Bundesnetzagentur / SMARD.de | Day-ahead prices, bidding zone NL, via `https://api.energy-charts.info/price?bzn=NL` | API field `license_info`: "CC BY 4.0 (creativecommons.org/licenses/by/4.0) from Bundesnetzagentur \| SMARD.de" | **Yes**, with credit (CC BY 4.0). We convert the prices to integers (€/MWh × 100), expand hourly prices to quarter-hours, fill missing days from the day before (listed per file in `filledDays`), and put them on our local-clock grid. | "Energy-Charts.info, Bundesnetzagentur \| SMARD.de", CC BY 4.0, with the changes listed above | UTC, Unix seconds. Hourly until 30 Sep 2025, quarter-hourly from 1 Oct 2025 | `public/data/prices-p0.json`, `prices-p1.json`, `prices-p2.json` |
| **PVGIS 5.3** (European Commission, Joint Research Centre) | Hourly PV output per kWp, seriescalc API, PVGIS-SARAH3, year 2023, lat 52.1 / lon 5.2 | Usage conditions: "The information provided by PVGIS is free and there are no restrictions on its use." Users are asked to acknowledge the source. | **Yes**, with credit. Called only from `scripts/`: "access to PVGIS APIs via AJAX is not allowed"; rate limit 30 calls/s per IP. | "Data and calculations based on PVGIS – © European Union, Joint Research Centre" | UTC; each hourly value is stamped `HH:11` and centred on that time, so we place it on `HH-0:15`…`HH+0:45` UTC (checked: the summer mean falls at solar noon) | `public/data/solar.json` |
| **Het Normo**, "Standaardprofielen elektriciteit 2027" v1.00 (Energiedatawijzer) | Column `E1A_AZI_A`: household connections ≤ 3×25 A, single meter, without feed-in, consumption fractions per quarter-hour. Also `2027_Night.csv` to check our off-peak calendar (not published). | **No licence stated** on the download page, the profiles overview or the site's legal pages. Footer: "Copyright Energiedatawijzer 2026". | **Pending.** Permission requested from Het Normo. Until a written yes, the derived file is built by `npm run data:profile` (locally and in CI) and is gitignored; nothing from the ZIP is committed. A refusal blocks production (M6). | "Standaardprofiel E1A 2027, Het Normo (Energiedatawijzer)" | CET all year (no daylight saving time); the first column is the end of the quarter-hour | `public/data/load-profile.json` (built, never committed) |

Sources:
- energy-charts: <https://api.energy-charts.info/> (the licence text is in every API response)
- PVGIS usage conditions: <https://joint-research-centre.ec.europa.eu/photovoltaic-geographical-information-system-pvgis/general-information/usage-conditions-data-protection_en>
- PVGIS API: <https://joint-research-centre.ec.europa.eu/photovoltaic-geographical-information-system-pvgis/getting-started-pvgis/api-non-interactive-service_en>
- Het Normo profiles: <https://energiedatawijzer.nl/documenten/profielen-elektriciteit-2027/>

**A user's own meter export (CSV).** Not a data source of ours: it is read in the browser and never sent or
stored. Its clock: a stated offset (`Z`, `+02:00`) wins; a time column with UTC or GMT in its name is UTC;
otherwise it is Dutch local time. A file with a time in the hour the Dutch clock skips in spring is read as
winter time (UTC+1) all year. HomeWizard's layout comes from its
[help page](https://helpdesk.homewizard.com/en/articles/6664029-how-to-export-and-use-csv-files) (checked on
2026-12-22): cumulative readings, each at the time in its row, on the Dutch clock.

Rejected price sources: ENTSO-E Transparency Platform (day-ahead prices are
not on its list of data free for re-use; they come from the power exchanges,
and the API needs a token) and EnergyZero (no published licence for its API).

## Code shipped to the browser

| Library | Licence | Use |
|---|---|---|
| React, React DOM | MIT | The one calculator island on `/bereken` |
| uPlot | MIT | The typical-day chart on `/bereken` |
| Papa Parse | MIT | Reading a meter export (CSV) on `/bereken`; loaded only when a file is read |

Build-only tools (Astro, Vite, Vitest, tsx, fflate, ESLint, TypeScript) are
not shipped to visitors; their licences are in `node_modules` and the lockfile.

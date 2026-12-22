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
| **4TU.ResearchData**: R.M.W. van Rossum, "Data underlying the master thesis: Designing future-proof electricity distribution network tariffs in the Netherlands" (TU Delft, 2021; meters read out by Stedin) | The day rhythm: average use per quarter-hour on a weekday, Saturday and Sunday, over the 194 homes that the dataset lists as heating with gas, without solar panels or an EV, 2 July to 31 October 2020. About 10 of them do feed some power in; leaving those out changes no result by more than €2 a year | Licence field: "CC0" (<https://creativecommons.org/publicdomain/zero/1.0/>) | **Yes.** We publish only the average over the homes; their own data stays in `.cache/`. | "R.M.W. van Rossum, TU Delft / 4TU.ResearchData" (not required by CC0) | Dutch local time (checked: the homes' feed-in is centred on 13:50 in August and 12:09 after 25 October). A label is the end of its quarter-hour (inferred: the first row, 00:00, is zero for every home) | `public/data/load-profile.json`, source "4TU.ResearchData (Van Rossum, 2021) + CBS (2025)" |
| **CBS**, "Verbeterd inzicht in energieverbruik van woningen met slimme-metergegevens" (2025), table 4.5 | The use per month: row "CV of blokverwarming, geen zonnestroominstallatie", 2023, rounded to 10 kWh by CBS | "Tenzij anders vermeld, is op de inhoud van deze website de Creative Commons Naamsvermelding (CC BY 4.0) van toepassing." | **Yes**, with credit (CC BY 4.0). We scale the day rhythm to each month's share and put it on the 2027 calendar. | "CBS", CC BY 4.0, with the change listed above | Calendar months | the same file |

Sources:
- energy-charts: <https://api.energy-charts.info/> (the licence text is in every API response)
- PVGIS usage conditions: <https://joint-research-centre.ec.europa.eu/photovoltaic-geographical-information-system-pvgis/general-information/usage-conditions-data-protection_en>
- PVGIS API: <https://joint-research-centre.ec.europa.eu/photovoltaic-geographical-information-system-pvgis/getting-started-pvgis/api-non-interactive-service_en>
- 4TU dataset: <https://data.4tu.nl/datasets/ae26f394-bdd7-4610-b229-a6cae0013456> (checked 2026-12-22)
- CBS paper: <https://www.cbs.nl/nl-nl/longread/discussion-papers/2025/verbeterd-inzicht-in-energieverbruik-van-woningen-met-slimme-metergegevens?onepage=true>, terms: <https://www.cbs.nl/nl-nl/over-ons/website/copyright> (checked 2026-12-22)

**A user's own meter export (CSV).** Not a data source of ours: it is read in the browser and never sent or
stored. Its clock: a stated offset (`Z`, `+02:00`) wins; a time column with UTC or GMT in its name is UTC;
otherwise it is Dutch local time. A file with a time in the hour the Dutch clock skips in spring is read as
winter time (UTC+1) all year. HomeWizard's layout comes from its
[help page](https://helpdesk.homewizard.com/en/articles/6664029-how-to-export-and-use-csv-files) (checked on
2026-12-22): cumulative readings, each at the time in its row, on the Dutch clock.

Rejected price sources: ENTSO-E Transparency Platform (day-ahead prices are
not on its list of data free for re-use; they come from the power exchanges,
and the API needs a token) and EnergyZero (no published licence for its API).

Rejected load profile sources: Het Normo's standard profiles (no licence
stated), GridFlex Heeten (CC BY-NC-SA: no commercial use) and the German BDEW
profiles (no licence found).

## Code shipped to the browser

| Library | Licence | Use |
|---|---|---|
| React, React DOM | MIT | The one calculator island on `/bereken` |
| uPlot | MIT | The typical-day chart on `/bereken` |
| Papa Parse | MIT | Reading a meter export (CSV) on `/bereken`; loaded only when a file is read |

Build-only tools (Astro, Vite, Vitest, tsx, ESLint, TypeScript) are
not shipped to visitors; their licences are in `node_modules` and the lockfile.

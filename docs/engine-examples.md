# Engine example households

Hand-calculated examples that pin the calculation engine (`src/engine/`). Each amount below is computed by hand from the method and checked by a test. If you find a difference, please [report it](../CONTRIBUTING.md).

Licence: CC BY 4.0 (see `LICENSE-content.md`). The amounts are test values, **not** real 2027 tariffs.

## Conventions

- A year is 365 days × 96 quarter-hours = 35,040 slots on the Dutch local clock (Europe/Amsterdam). On the spring daylight-saving day the missing hour is copied from the hour before. On the autumn day the repeated hour is dropped. 29 February is dropped.
- kWh per slot; "slot 40" is 10:00–10:15.
- Battery losses: the round-trip efficiency η is split evenly, √η on charging and √η on discharging. Batteries start empty. The power limit (kW ÷ 4 per slot) applies to the energy drawn from or delivered to the grid and home side.
- Shifting: the energy actually moved (capped at the evening load) is divided over the appliances **in proportion to what each requested**. Each appliance becomes a 1-hour block spread evenly over its 4 slots. Blocks are placed one after another, each at the cheapest start slot; when several start slots cost the same, the earliest wins. A block only moves if its new place costs less than what taking it out of the evening saves; otherwise it stays in the evening (for example when the evening already falls in a cheap dal window).

## Test tariffs

| Name | Value |
|---|---|
| Energy tax | € 0.10 / kWh excl. VAT |
| VAT | 21% |
| Minimum feed-in compensation | 50% of the bare supply tariff |
| Fixed contract, one rate | € 0.30 / kWh (incl. tax and VAT), compensation € 0.05, feed-in costs € 0.10 |
| Dynamic offer | spot + € 0.02 markup; feed-in fee € 0.01 |

**Export value, fixed contract.** The bare supply tariff is 0.30 / 1.21 − 0.10 = 0.147934. Half of that is 0.073967, which is more than the 0.05 compensation, so the household gets 0.073967. After 0.10 feed-in costs, the value is **−0.026033 per exported kWh**: exporting costs money.

## H1 — flat load, midday sun

Load 0.1 kWh in every slot. PV 0.3 kWh in slots 40–55 (10:00–13:45) every day.

| Quantity | Calculation | Value | Test |
|---|---|---|---|
| Import per day | 80 slots × 0.1 | 8.0 kWh | `gridFlows` H1 |
| Export per day | 16 slots × 0.2 | 3.2 kWh | `gridFlows` H1 |
| Import per year | 8.0 × 365 | 2920 kWh | `gridFlows` H1 |
| Export per year | 3.2 × 365 | 1168 kWh | `gridFlows` H1 |
| Self-consumption | (4.8 − 3.2) / 4.8 | 1/3 | `selfConsumption` |
| Bill, fixed one rate | 2920 × 0.30 + 1168 × 0.026033 | **€ 906.41** | `bill` H1 one rate |
| Bill, dal € 0.20 from 23:00 to 07:00 | (2920 − 1168) × 0.30 + 1168 × 0.20 + 30.41 (the export cost, 1168 × 0.026033) | **€ 789.61** | `bill` H1 dal |
| Bill, dynamic, spot € 0.10 flat | 2920 × (0.10 + 0.02 + 0.10) × 1.21 − 1168 × (0.10 − 0.01) = 777.30 − 105.12 | **€ 672.18** | `bill` dynamic |
| Bill, dynamic, spot −0.05 while exporting | export revenue (−0.05 − 0.01) × 1168 = −70.08, so 672.18 + 105.12 + 70.08 | **€ 847.38** | `bill` negative spot |

**H1 + 5 kWh battery, mode 1** (5 kWh, 2.5 kW, η = 0.9). The 3.2 kWh daily surplus fits within the capacity and the 0.625 kWh per slot charge limit. Stored: 3.2 × √0.9 = 3.0358 kWh. Delivered in the evening: 3.0358 × √0.9 = **2.88 kWh**. So import is 8.0 − 2.88 = **5.12 kWh/day** and export is 0. With a 1 kWh battery: export is 3.2 − 1/√0.9 = **2.1459 kWh/day**.

**H1 + shifting** (washing machine 7×/week at 1 kWh, dishwasher 7×/week at 1 kWh, both allowed in daytime). Requested: 2 kWh/day. The evening window (19:00–22:00) only holds 12 × 0.1 = **1.2 kWh**, so 1.2 kWh moves per day, in 1-hour blocks into the slots where it costs least. Here those are PV surplus slots, where a kWh costs the −0.026033 export value instead of 0.30 import. Effect: **438 kWh** less import and less export per year. Saving: 438 × (0.30 + 0.026033) = **€ 142.80/year**.

## H2 — battery trading on price (mode 2)

No load, no PV. Prices: € 0.05 in slots 8–15 (02:00–03:45), € 0.40 in slots 72–79 (18:00–19:45), € 0.20 otherwise. Battery 5 kWh, 2.5 kW, η = 0.9.

- k = ⌈5 / 0.625⌉ = 8 slots to fill or empty the battery.
- Trade only if mean(dearest 8) × η > mean(cheapest 8): 0.40 × 0.9 = 0.36 > 0.05, so yes.
- Charge 8 × 0.625 = **5.0 kWh** from the grid (state of charge 5 × √0.9 = 4.743).
- Discharge 4.743 × √0.9 = **4.5 kWh**, exported in slots 72–79.
- Flat day, or cheap 0.19 against dear 0.20 (0.20 × 0.9 = 0.18 < 0.19): **no trading**.

## M1 — a smart-meter file

1 kWp that makes 0.3 kWh in slots 40–59 (6.0 kWh/day). The meter shows, per day, an export of 0.2 in slots 40–55 and 0.1 in slots 60–63 (3.6 kWh), and an import of 0.1 in slots 72–87 (1.6 kWh).

- Solar power used directly: 6.0 − 3.6 = 2.4 kWh. Room for it (what the panels should make beyond the measured export): 16 × 0.1 + 4 × 0.3 = 2.8 kWh. So every slot gets **6/7** of its room.
- Slot 40: PV 0.2 + 0.1 × 6/7 = **0.2857**, load 0.1 × 6/7 = **0.0857**. PV − load is still the measured 0.2.
- Slots 60–63: the panels should make nothing, but the meter shows export. PV = that export, **0.1**.
- With 0 kWp filled in: PV is taken as 3.6 / 0.9 = **4.0 kWh/day** on the south shape (at least 10% self-use).

A file with one reading per day, import 5 and export 2 kWh: use = 5 + 6 − 2 = **9 kWh**, spread over the day like the standard profile. A day with 9 kWh export, more than the 6 the panels should make: PV = 9 / 0.9 = **10**, use = 5 + 10 − 9 = **6 kWh**.

## Ranges and verdict

- 24 runs = 3 price periods × feed-in costs low/high × efficiency low/high × battery cost low/high. Battery cost per year: the low corner is the low price divided by the long lifetime (e.g. 5000 / 15 = **€ 333.33**), the high corner the high price divided by the short lifetime (7000 / 10 = **€ 700**).
- 3 more runs at the midpoint of every range, one per price period. "Expected" is the median of these three.
- Pessimistic = lowest, optimistic = highest of all 27.
- The advice is **clear** only if one card beats every other card by at least the tie threshold (e.g. € 25/year) in all 27 runs. Otherwise: "Het verschil is te klein om zeker te zijn".

- "Een jaar wachten" is a **one-off** amount: the expected drop in the price of the best battery (price × yearly drop). It isn't a yearly saving, so it never competes with the other cards. It only holds back the battery: if the battery wins, but in some run its lead over the next best card is no more than that drop, the advice is to wait a year before buying one.

**Example** (H1, spot € 0.20 flat in all three periods, batteries priced out of reach):

| Card | Feed-in costs € 0.05 | Feed-in costs € 0.10 |
|---|---|---|
| Verbruik verschuiven | 438 × (0.30 − 0.023967) = **€ 120.90** | **€ 142.80** |
| Dynamisch + verschuiven | 848.01 − 908.70 + 86.37 = **€ 25.68** | 906.41 − 908.70 + 86.37 = **€ 84.08** |

The dynamic bill is 2920 × 0.3872 − 1168 × 0.19 = 1130.62 − 221.92 = 908.70. Shifting 438 kWh into surplus saves 438 × (0.3872 − 0.19) = 86.37. The gap between the two cards, from the unrounded amounts, is 95.23 or 58.72. That's clear with a € 25 threshold, but "te klein" with a € 100 threshold.

// SPDX-License-Identifier: AGPL-3.0-or-later
// Its own module so the form can use it without pulling the engine into /bereken's first load.
import { HOLIDAYS_2027 } from '../config/tariffs-2027';
import { slotIndex, SLOTS_PER_DAY } from './time';

/** Day-of-year index of each 2027 public holiday (the calendar the load profile is shaped on). */
export const HOLIDAY_DAYS = HOLIDAYS_2027.value.map(([m, d]) => slotIndex(m, d, 0) / SLOTS_PER_DAY);

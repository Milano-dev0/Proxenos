// SPDX-License-Identifier: AGPL-3.0-or-later
// Public entry of the calculation engine (called by the worker from M2 on).
export { evaluate, runs, type Assumptions, type CardResult, type Range, type Verdict } from './scenarios';
export type { CardId, Household } from './options';
export type { Contract, DalWindow, DynamicContract, FixedContract, TaxAssumptions } from './bill';
export type { Flex, ShiftWindows } from './shift';
export { SLOTS, toLocalGrid, weekdaysOf, type Series } from './time';
export { dalMask } from './bill';
export { HOLIDAY_DAYS } from './holidays';
export { run, type Edits, type RunData, type RunInput, type RunOutput } from './run';
export { buildProfiles, type Measured, type Orientation, type QuickInput } from './profile';

// SPDX-License-Identifier: AGPL-3.0-or-later
// Build public/data/load-profile.json from Het Normo's 2027 standard profiles (column E1A_AZI_A).
// No reuse licence is stated, so the output is gitignored and built here, locally and in CI.
// Run: npm run data:profile
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { strFromU8, unzipSync } from 'fflate';
import { DAL_PRESETS, HOLIDAYS_2027 } from '../src/config/tariffs-2027';
import { dalMask } from '../src/engine/bill';
import { slotIndex, SLOTS, SLOTS_PER_DAY, toLocalGrid, weekdaysOf } from '../src/engine/time';
import { parseFlagCsv, parseProfileCsv, toFractions } from './lib/load-profile';

const URL_ZIP = 'https://energiedatawijzer.nl/app/uploads/Documenten/Profielen/Profielen/Profielen-elektriciteit-2027-v1.00-readme-v1.01.zip';
const CACHE = '.cache/profiles-2027.zip';
const CSV = 'Standaardprofielen elektriciteit 2027 versie 1.00.csv';
const COLUMN = 'E1A_AZI_A';

if (!existsSync(CACHE)) {
  const res = await fetch(URL_ZIP);
  if (!res.ok) throw new Error(`${URL_ZIP}: HTTP ${res.status}`);
  mkdirSync('.cache', { recursive: true });
  writeFileSync(CACHE, new Uint8Array(await res.arrayBuffer()));
}
const files = unzipSync(readFileSync(CACHE));
const text = (name: string) => {
  if (!files[name]) throw new Error(`${name} not in ${CACHE}`);
  return strFromU8(files[name]);
};

// Self-check: our 2027 night-dal calendar (23:00-07:00, weekends, holidays) must match Het Normo's own.
const holidays = HOLIDAYS_2027.value.map(([m, d]) => slotIndex(m, d, 0) / SLOTS_PER_DAY);
const ours = dalMask({ ...DAL_PRESETS.nacht, holidays }, weekdaysOf('2027-01-01'));
const theirs = toLocalGrid(parseFlagCsv(text('2027_Night.csv'), 2027), 15, 'repeat').values; // 0 = dal
let differ = 0;
for (let i = 0; i < SLOTS; i++) if (ours[i] !== 1 - theirs[i]) differ++;
if (differ > 40) {
  console.error(`dal calendar differs from Het Normo 2027_Night.csv in ${differ} quarter-hours`);
  process.exit(1);
}

const fractionsE9 = toFractions(parseProfileCsv(text(CSV), COLUMN));
mkdirSync('public/data', { recursive: true });
writeFileSync(
  'public/data/load-profile.json',
  JSON.stringify({
    source: 'Het Normo, Standaardprofielen elektriciteit 2027 v1.00',
    license: 'onbekend — toestemming aangevraagd',
    credit: 'Standaardprofiel E1A 2027, Het Normo (Energiedatawijzer)',
    fetchedOn: new Date().toISOString().slice(0, 10),
    column: COLUMN,
    fractionsE9,
  }),
);
console.log(`load-profile: ${COLUMN}, dal calendar differs in ${differ} quarter-hours`);

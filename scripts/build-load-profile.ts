// SPDX-License-Identifier: AGPL-3.0-or-later
// Build public/data/load-profile.json: the average day of 194 Dutch homes (4TU.ResearchData, CC0),
// scaled to the use per month that CBS publishes (CC BY 4.0). The homes' own data stays in .cache/.
// Run: npm run data:profile
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { CBS_MONTHLY_KWH, checkProfile, dayShapes, homeColumns, toFractions } from './lib/load-profile';

// https://data.4tu.nl/datasets/ae26f394-bdd7-4610-b229-a6cae0013456
const DATASET = 'https://data.4tu.nl/file/ae26f394-bdd7-4610-b229-a6cae0013456';
const FILES = {
  'Characteristics.csv': ['2fa66ad1-f78c-4d70-aeaa-b9aba0b7cde1', 'b6719e53674f0173e84ef09549b5c7d3501912d479323f725fd2ac00376ff1dc'],
  'Demand_kW.csv': ['68937241-5c68-4512-b4c5-e97bd60ae4b5', 'dceed123c268ac94df787696b8b6cc359fccf8491369afbfbf40f2ca8534d289'],
} as const;

async function text(name: keyof typeof FILES): Promise<string> {
  const [id, sha256] = FILES[name];
  const path = `.cache/${name}`;
  if (!existsSync(path)) {
    const res = await fetch(`${DATASET}/${id}`);
    if (!res.ok) throw new Error(`${DATASET}/${id}: HTTP ${res.status}`);
    mkdirSync('.cache', { recursive: true });
    writeFileSync(path, new Uint8Array(await res.arrayBuffer()));
  }
  const bytes = readFileSync(path);
  const got = createHash('sha256').update(bytes).digest('hex');
  if (got !== sha256) throw new Error(`${path} is not the file we checked (SHA-256 ${got}); delete it to download it again`);
  return bytes.toString('utf8');
}

const demand = await text('Demand_kW.csv');
const columns = homeColumns(await text('Characteristics.csv'), demand.slice(0, demand.indexOf('\n')));
const fractionsE9 = toFractions(dayShapes(demand, columns), CBS_MONTHLY_KWH);
const problems = checkProfile(fractionsE9, CBS_MONTHLY_KWH);
if (problems.length) {
  console.error(`load-profile: ${problems.join('; ')}`);
  process.exit(1);
}

mkdirSync('public/data', { recursive: true });
writeFileSync(
  'public/data/load-profile.json',
  JSON.stringify({
    source: '4TU.ResearchData (Van Rossum, 2021) + CBS (2025)',
    license: 'CC0 (4TU.ResearchData) + CC BY 4.0 (CBS)',
    credit: 'Dagritme: R.M.W. van Rossum, TU Delft / 4TU.ResearchData (CC0). Maandverbruik: CBS (CC BY 4.0). Bewerkt door Proxenos.',
    fetchedOn: new Date().toISOString().slice(0, 10),
    homes: columns.length,
    fractionsE9,
  }),
);
console.log(`load-profile: ${columns.length} homes`);

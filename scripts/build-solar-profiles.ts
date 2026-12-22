// SPDX-License-Identifier: AGPL-3.0-or-later
// Build normalised solar profiles (Wh per kWp per quarter-hour) for four orientations from PVGIS.
// PVGIS may only be called from scripts, never from the browser (JRC: no AJAX; 30 calls/s per IP).
// Run: npm run data:solar
import { mkdirSync } from 'node:fs';
import { toLocalGrid } from '../src/engine/time';
import { writeData } from './lib/data-file';
import { checkSolar, parsePvgisTime, toLocalYear } from './lib/solar';

const LAT = 52.1; // central Netherlands (De Bilt)
const LON = 5.2;
const YEAR = 2023; // newest year in PVGIS-SARAH3
const LOSS = 14; // %, the PVGIS default system loss

async function hourly(angle: number, aspect: number): Promise<{ utcMs: number; value: number }[]> {
  const url =
    `https://re.jrc.ec.europa.eu/api/v5_3/seriescalc?lat=${LAT}&lon=${LON}&peakpower=1&loss=${LOSS}` +
    `&angle=${angle}&aspect=${aspect}&startyear=${YEAR}&endyear=${YEAR}&pvcalculation=1&outputformat=json`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  const j = (await res.json()) as { outputs: { hourly: { time: string; P: number }[] } };
  return j.outputs.hourly.map((h) => ({ utcMs: parsePvgisTime(h.time), value: h.P })); // W for 1 kWp = Wh per hour
}

async function profile(angle: number, aspect: number): Promise<Float64Array> {
  const v = toLocalGrid(toLocalYear(await hourly(angle, aspect)), 60, 'split').values;
  // PVGIS values are centred on HH:11, not HH:30: move each hour one quarter earlier (HH-0:15..HH+0:45).
  // The quarter that wraps from the start of the year to the end is midnight, so it is 0.
  const out = new Float64Array(v.length);
  out.set(v.subarray(1));
  out[v.length - 1] = v[0];
  return out;
}

// builder's call: 35 degrees for single-orientation roofs; east-west as two halves at 15 degrees
const south = await profile(35, 0);
const east = await profile(35, -90);
const west = await profile(35, 90);
const ewEast = await profile(15, -90);
const ewWest = await profile(15, 90);
const eastWest = ewEast.map((v, i) => (v + ewWest[i]) / 2);
const ints = (s: Float64Array) => Array.from(s, (v) => Math.round(v));
const whPerKwp = { south: ints(south), eastWest: ints(eastWest), east: ints(east), west: ints(west) };

const problems = checkSolar(whPerKwp);
if (problems.length) {
  console.error(`solar: ${problems.join('; ')}`);
  process.exit(1);
}

mkdirSync('public/data', { recursive: true });
const wrote = writeData('public/data/solar.json', {
  source: 'PVGIS 5.3',
  license: 'Free use with acknowledgement (PVGIS usage conditions)',
  credit: 'Data and calculations based on PVGIS – © European Union, Joint Research Centre',
  fetchedOn: new Date().toISOString().slice(0, 10),
  year: YEAR,
  lat: LAT,
  lon: LON,
  lossPct: LOSS,
  whPerKwp,
});
if (!wrote) console.log('nothing new');
for (const [k, v] of Object.entries({ south, eastWest, east, west })) {
  console.log(`${k}: ${(v.reduce((a, b) => a + b, 0) / 1000).toFixed(0)} kWh/kWp`);
}

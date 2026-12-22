// SPDX-License-Identifier: AGPL-3.0-or-later
// Fails when a source was checked too long ago or the prices are behind. Runs weekly (monitor.yml), not in npm test:
// a date that passes must not block a pull request about something else.
// Run: npm run check:dates
import { readFileSync } from 'node:fs';
import { CONTRACT_POINTS } from '../src/config/contract';
import { PARTNERS } from '../src/config/partners';
import * as tariffs from '../src/config/tariffs-2027';
import { oldDates } from './lib/dates';

const prices = JSON.parse(readFileSync('public/data/prices-p0.json', 'utf8')) as { to: string };
const old = oldDates(new Date(), { tariffs: { ...tariffs }, contract: CONTRACT_POINTS, partners: PARTNERS }, prices.to);
for (const line of old) console.error(line);
if (old.length) process.exit(1);
console.log('all sources and prices are recent enough');

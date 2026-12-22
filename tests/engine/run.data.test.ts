// SPDX-License-Identifier: AGPL-3.0-or-later
// run() on the real data files (prices, solar, the built household profile).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FIXED_DEFAULT } from '../../src/config/tariffs-2027';
import { pricesThroughOf, toRunData } from '../../src/app/data';
import { run, type RunData, type RunInput } from '../../src/engine/run';
import { SPEED_LIMIT_MS } from './households';

const files = ['prices-p0', 'prices-p1', 'prices-p2', 'solar', 'load-profile'].map((f) => `public/data/${f}.json`);
const read = (f: string) => JSON.parse(readFileSync(f, 'utf8'));

describe('run on real data', () => {
  const load = (): RunData => {
    const [p0, p1, p2, solar, profile] = files.map(read);
    return toRunData({ prices: [p0, p1, p2], solar, profile });
  };
  const reference: RunInput = {
    quick: { importNormalKwh: 1600, importDalKwh: 1100, exportKwh: 3200, kWp: 4.5, orientation: 'south' },
    contract: {
      kind: 'fixed',
      normalPerKwh: FIXED_DEFAULT.normalPerKwh.value,
      dalPerKwh: FIXED_DEFAULT.dalPerKwh.value,
      feedInPerKwh: FIXED_DEFAULT.feedInPerKwh.value,
      feedInCostPerKwh: 0,
      fixedPerYear: FIXED_DEFAULT.fixedPerYear.value,
    },
    dal: 'nacht',
    flex: { washesPerWeek: 4, washKwh: 0.9, dishwasherDaytime: true, dishPerWeek: 5, dishKwh: 1, evKwhPerWeek: 0, evHomeDaytime: false },
  };

  it('gives every card finite numbers and the price date', () => {
    const r = run(reference, load());
    for (const c of r.cards) for (const v of [c.pess, c.expected, c.opt]) expect(Number.isFinite(v), c.id).toBe(true);
    expect(r.pricesThrough).toBe(pricesThroughOf(read(files[0]).to)); // moves along with every price refresh
    expect(r.pvScaled).toBe(false); // 4.5 kWp south can make 3,200 kWh of feed-in: the user's figures stand
  });

  it('stays within the Node speed limit after a warm-up (3 s on a 4x throttled phone)', () => {
    const d = load();
    run(reference, d);
    // fastest of three: other test files share the CPU, and we measure the engine, not the contention
    const times = [0, 1, 2].map(() => {
      const t = performance.now();
      run(reference, d);
      return performance.now() - t;
    });
    expect(Math.min(...times)).toBeLessThan(SPEED_LIMIT_MS);
  });
});

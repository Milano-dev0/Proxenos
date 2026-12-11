// SPDX-License-Identifier: AGPL-3.0-or-later
// Guards the speed budget by counting work instead of milliseconds, which vary per machine.
import { describe, expect, it, vi } from 'vitest';
import { battery } from '../../src/engine/battery';
import { runOnce } from '../../src/engine/options';
import { evaluate, runs } from '../../src/engine/scenarios';
import { series } from '../../src/engine/time';
import { assumptions, h1Household } from './households';

vi.mock('../../src/engine/battery', async (original) => {
  const real = await original<typeof import('../../src/engine/battery')>();
  return { ...real, battery: vi.fn(real.battery) };
});

const three = () => assumptions({ spots: [series(0.1), series(0.2), series(0.3)] });

describe('evaluate', () => {
  it('simulates a year once per price period, feed-in cost and efficiency: the battery price changes no kWh', () => {
    vi.mocked(battery).mockClear();
    evaluate(h1Household(), three());
    // 3 periods x (2 feed-in costs x 2 efficiencies + the midpoint) = 15 years, 8 battery variants each
    expect(vi.mocked(battery).mock.calls.length).toBe(15 * 8);
  });

  it('still reports the range over all 27 runs', () => {
    const nets = runs(three()).map((p) => runOnce(h1Household(), p).cards.batterij.best.net);
    const card = evaluate(h1Household(), three()).cards.find((c) => c.id === 'batterij')!;
    expect(nets).toHaveLength(27);
    expect([card.pess, card.opt]).toEqual([Math.min(...nets), Math.max(...nets)]);
  });
});

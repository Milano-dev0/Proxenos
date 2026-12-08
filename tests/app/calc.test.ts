// SPDX-License-Identifier: AGPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import { createCalculator } from '../../src/app/calc';
import { toRunData } from '../../src/app/data';
import { fixtureFiles, validInput } from './fixtures';

const load = () => Promise.resolve(toRunData(fixtureFiles()));

describe('createCalculator', () => {
  it('calculates on the main thread when there is no Worker', async () => {
    const r = await createCalculator({ makeWorker: () => null, load }).calculate(validInput());
    expect(r.cards).toHaveLength(5);
    expect(r.ms).toBeGreaterThanOrEqual(0);
    expect(r.periods).toHaveLength(3);
  });

  it('falls back to the main thread when creating the worker throws', async () => {
    const calc = createCalculator({
      makeWorker: () => {
        throw new Error('blocked');
      },
      load,
    });
    expect((await calc.calculate(validInput())).cards).toHaveLength(5);
  });

  it('reports a data failure, and a later try loads again', async () => {
    let calls = 0;
    const flaky = () => (++calls === 1 ? Promise.reject(new Error('offline')) : load());
    const calc = createCalculator({ makeWorker: () => null, load: flaky });
    await expect(calc.calculate(validInput())).rejects.toThrow('data');
    expect((await calc.calculate(validInput())).cards).toHaveLength(5);
  });

  it('drops an older answer when a newer calculation has started', async () => {
    const calc = createCalculator({ makeWorker: () => null, load });
    const first = calc.calculate(validInput());
    const second = calc.calculate(validInput());
    await expect(first).rejects.toThrow('stale');
    expect((await second).cards).toHaveLength(5);
  });
});

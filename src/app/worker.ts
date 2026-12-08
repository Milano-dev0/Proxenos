// SPDX-License-Identifier: AGPL-3.0-or-later
// Web Worker: loads the data once, then runs the engine for each request. Nothing leaves the device.
import { run, type RunInput } from '../engine';
import { loadRunData, type LoadedData } from './data';

const ctx = self as unknown as {
  postMessage(message: unknown): void;
  onmessage: ((e: MessageEvent<{ id: number; input: RunInput }>) => void) | null;
};
let data: Promise<LoadedData> | null = null;

ctx.onmessage = async ({ data: { id, input } }) => {
  if (!data) {
    data = loadRunData().catch((e: unknown) => {
      data = null; // a later request tries again
      throw e;
    });
  }
  let d: LoadedData;
  try {
    d = await data;
  } catch {
    ctx.postMessage({ id, error: 'data' });
    return;
  }
  try {
    const t = performance.now();
    const r = run(input, d);
    ctx.postMessage({ id, result: { ...r, periods: d.periods, ms: performance.now() - t } });
  } catch (e) {
    ctx.postMessage({ id, error: String(e) });
  }
};

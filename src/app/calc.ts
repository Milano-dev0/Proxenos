// SPDX-License-Identifier: AGPL-3.0-or-later
// Runs the calculation in a Web Worker, or on the main thread when there is none (or it fails).
// The engine and the data are loaded only on the first calculation, so they are not in the first page load.
import type { RunInput, RunOutput } from '../engine';
import type { LoadedData, Period } from './data';

export type CalcResult = RunOutput & { periods: Period[]; ms: number };
type Reply = { id: number; result?: CalcResult; error?: string };
type Job = { input: RunInput; resolve: (r: CalcResult) => void; reject: (e: Error) => void };

const defaultWorker = (): Worker | null =>
  typeof Worker === 'undefined' ? null : new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
const defaultLoad = () => import('./data').then((m) => m.loadRunData());

export function createCalculator(opts: { makeWorker?: () => Worker | null; load?: () => Promise<LoadedData> } = {}) {
  const makeWorker = opts.makeWorker ?? defaultWorker;
  const load = opts.load ?? defaultLoad;
  let worker: Worker | null | undefined; // undefined: not tried yet; null: main thread from now on
  let data: Promise<LoadedData> | null = null;
  let latest = 0;
  const jobs = new Map<number, Job>();

  async function onMainThread(input: RunInput): Promise<CalcResult> {
    if (!data) {
      data = load().catch(() => {
        data = null; // a later click tries again
        throw new Error('data');
      });
    }
    const d = await data;
    const { run } = await import('../engine/run');
    const t = performance.now();
    const r = run(input, d);
    return { ...r, periods: d.periods, ms: performance.now() - t };
  }

  function getWorker(): Worker | null {
    if (worker !== undefined) return worker;
    try {
      worker = makeWorker();
    } catch {
      worker = null;
    }
    if (worker) {
      worker.onmessage = ({ data: reply }: MessageEvent<Reply>) => {
        const job = jobs.get(reply.id);
        if (!job) return;
        jobs.delete(reply.id);
        if (reply.result) job.resolve(reply.result);
        else job.reject(new Error(reply.error ?? 'error'));
      };
      worker.onerror = () => {
        // the worker can't run here (CSP, old browser): finish its jobs on the main thread, and stay there
        worker?.terminate();
        worker = null;
        for (const [id, job] of jobs) {
          jobs.delete(id);
          onMainThread(job.input).then(job.resolve, job.reject);
        }
      };
    }
    return worker;
  }

  return {
    async calculate(input: RunInput): Promise<CalcResult> {
      const id = ++latest;
      const w = getWorker();
      const result = w
        ? await new Promise<CalcResult>((resolve, reject) => {
            jobs.set(id, { input, resolve, reject });
            w.postMessage({ id, input });
          })
        : await onMainThread(input);
      if (id !== latest) throw new Error('stale');
      return result;
    },
  };
}

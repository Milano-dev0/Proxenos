// SPDX-License-Identifier: AGPL-3.0-or-later
// Every data file we publish names its source and licence, and that source is in the licence review.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CBS_MONTHLY_KWH, checkProfile } from '../scripts/lib/load-profile';

const tracked = (path: string) =>
  execFileSync('git', ['ls-files', path], { encoding: 'utf8' }).split('\n').filter(Boolean);
const dataFiles = tracked('public/data').filter((f) => f.endsWith('.json'));
const header = (f: string) => JSON.parse(readFileSync(f, 'utf8')) as Record<string, unknown>;

describe('published data', () => {
  it('every committed public/data file names its source, licence and credit', () => {
    for (const f of dataFiles) {
      const h = header(f);
      for (const key of ['source', 'license', 'credit', 'fetchedOn']) {
        expect(typeof h[key] === 'string' && (h[key] as string).length > 0, `${f}: ${key}`).toBe(true);
      }
      expect(h.fetchedOn, `${f}: fetchedOn`).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it('every data source is listed in docs/third-party.md', () => {
    const review = readFileSync('docs/third-party.md', 'utf8');
    for (const f of dataFiles) expect(review, f).toContain(header(f).source as string);
  });

  it('every data file the calculator loads is in the repository', () => {
    const names = ['load-profile', 'prices-p0', 'prices-p1', 'prices-p2', 'solar'];
    expect(dataFiles.sort()).toEqual(names.map((n) => `public/data/${n}.json`));
  });

  it('the load profile passes the check of its build script', () => {
    const { fractionsE9 } = JSON.parse(readFileSync('public/data/load-profile.json', 'utf8')) as { fractionsE9: number[] };
    expect(checkProfile(fractionsE9, CBS_MONTHLY_KWH)).toEqual([]);
  });
});

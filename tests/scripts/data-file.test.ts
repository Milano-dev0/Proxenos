// SPDX-License-Identifier: AGPL-3.0-or-later
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { writeData } from '../../scripts/lib/data-file';

it('leaves a data file alone when only the date would change', () => {
  const path = join(mkdtempSync(join(tmpdir(), 'proxenos-')), 'x.json');
  expect(writeData(path, { fetchedOn: '2027-01-02', values: [1, 2] })).toBe(true);
  expect(writeData(path, { fetchedOn: '2027-02-02', values: [1, 2] })).toBe(false);
  expect(JSON.parse(readFileSync(path, 'utf8')).fetchedOn).toBe('2027-01-02');
  expect(writeData(path, { fetchedOn: '2027-02-02', values: [1, 3] })).toBe(true);
  expect(JSON.parse(readFileSync(path, 'utf8'))).toEqual({ fetchedOn: '2027-02-02', values: [1, 3] });
});

// SPDX-License-Identifier: AGPL-3.0-or-later
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// A value import of the engine index from island code puts the whole engine in /bereken's first load,
// because the bundler can't split a module that is imported both statically and with import().
describe('the engine stays out of the first load', () => {
  it('island code imports only types from the engine index', () => {
    const files = ['src/app', 'src/components', 'src/config']
      .flatMap((d) => readdirSync(d, { recursive: true, encoding: 'utf8' }).map((f) => `${d}/${f.replaceAll('\\', '/')}`))
      .filter((f) => /\.tsx?$/.test(f) && f !== 'src/app/worker.ts');
    const offenders = files.filter((f) => /^import (?!type )[^;]*from '(\.\.\/)+engine';/m.test(readFileSync(f, 'utf8')));
    expect(offenders).toEqual([]);
  });

  it('island code loads the CSV reader only with import()', () => {
    const files = ['src/app', 'src/components']
      .flatMap((d) => readdirSync(d, { recursive: true, encoding: 'utf8' }).map((f) => `${d}/${f.replaceAll('\\', '/')}`))
      .filter((f) => /\.tsx?$/.test(f));
    const offenders = files.filter((f) => /^(import|export) (?!type )[^;]*from '(\.\.\/)+csv\//m.test(readFileSync(f, 'utf8')));
    expect(offenders).toEqual([]);
  });
});

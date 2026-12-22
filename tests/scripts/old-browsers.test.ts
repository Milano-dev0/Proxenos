// SPDX-License-Identifier: AGPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import { modernSyntax } from '../../scripts/lib/old-browsers';

describe('modernSyntax', () => {
  it.each([
    ['a?.b', 'optional chaining'],
    ['a?.[0]', 'optional chaining'],
    ['a?.()', 'optional chaining'],
    ['a??b', 'nullish'],
    ['a??=b', 'nullish'],
    ['t.replaceAll(".","")', 'replaceAll'],
    ['new Intl.NumberFormat("nl",{maximumFractionDigits:0})', 'minimumFractionDigits'],
  ])('reports %s in a script', (code, name) => {
    expect(modernSyntax('x.js', code).join()).toContain(name);
  });

  it.each([
    ['@layer base{a{color:red}}', '@layer'],
    ['a{padding-inline:1rem}', 'padding-inline'],
    ['a{padding-block:var(--x)}', 'padding-block'],
    ['a{margin-inline:auto}', 'margin-inline'],
  ])('reports %s in a stylesheet', (code, name) => {
    expect(modernSyntax('x.css', code).join()).toContain(name);
  });

  it('accepts what old browsers know, or may skip', () => {
    expect(modernSyntax('x.js', 'a?.5:1;import("./x.js");new Intl.NumberFormat("nl",{minimumFractionDigits:0,maximumFractionDigits:0})')).toEqual([]);
    expect(modernSyntax('x.css', '@layer properties{*{--tw-blur:initial}}a{padding-left:1rem}')).toEqual([]);
  });
});

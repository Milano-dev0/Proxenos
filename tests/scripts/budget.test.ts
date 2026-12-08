// SPDX-License-Identifier: AGPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import { firstLoadScripts, gzipBytes, textPageProblems } from '../../scripts/lib/budget';

describe('textPageProblems', () => {
  it('passes a page without scripts under 50 KB', () => {
    expect(textPageProblems('<html><body><p>x</p></body></html>', 1000)).toEqual([]);
  });

  it('flags an external module script', () => {
    const p = textPageProblems('<html><body><script type="module" src="/_astro/a.js"></script></body></html>', 1000);
    expect(p).toHaveLength(1);
    expect(p[0]).toContain('JavaScript');
  });

  it('flags an inline script', () => {
    expect(textPageProblems('<html><body><script>alert(1)</script></body></html>', 1000)).toHaveLength(1);
  });

  it('flags a page of 50 KB or more', () => {
    const p = textPageProblems('<html></html>', 51_200);
    expect(p).toHaveLength(1);
    expect(p[0]).toContain('50 KB');
  });
});

describe('firstLoadScripts', () => {
  const html =
    '<html><body><astro-island component-url="/_astro/Calc.x.js" renderer-url="/_astro/client.y.js"></astro-island>' +
    '<script type="module" src="/_astro/page.z.js"></script></body></html>';
  const files: Record<string, string> = {
    '_astro/Calc.x.js': 'import{a}from"./react.w.js";const c=()=>import("./chart.v.js");',
    '_astro/client.y.js': 'import{a}from"./react.w.js";',
    '_astro/page.z.js': 'console.log(1)',
    '_astro/react.w.js': 'export const a=1',
    '_astro/chart.v.js': 'export default 1',
  };

  it('follows static imports once each and skips dynamic import()', () => {
    expect(firstLoadScripts(html, (p) => files[p]).sort()).toEqual(
      ['_astro/Calc.x.js', '_astro/client.y.js', '_astro/page.z.js', '_astro/react.w.js'].sort(),
    );
  });

  it('measures gzip size', () => {
    expect(gzipBytes('a'.repeat(10_000))).toBeLessThan(200);
  });
});

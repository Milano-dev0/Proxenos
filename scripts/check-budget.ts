// SPDX-License-Identifier: AGPL-3.0-or-later
// Page budgets on the built site: text pages 0 JS and under 50 KB (HTML + CSS);
// /bereken at most 100 KB gzipped JavaScript on first load; no syntax that Safari 13 can't read. Run after `npm run build`.
// Run: npm run check:budget
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { firstLoadScripts, gzipBytes, textPageProblems } from './lib/budget';
import { modernSyntax } from './lib/old-browsers';

const DIST = 'dist';
const CALC_PAGE = 'bereken/index.html';
const CALC_MAX = 100 * 1024;

const read = (p: string) => readFileSync(join(DIST, p), 'utf8');
const pages = (readdirSync(DIST, { recursive: true }) as string[])
  .map((p) => p.replaceAll('\\', '/'))
  .filter((p) => p.endsWith('.html'));

let failed = false;
for (const page of pages.filter((p) => p !== CALC_PAGE)) {
  const html = read(page);
  const css = [...html.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*href="\/([^"]+)"/gi)].map((m) => m[1]);
  const total = Buffer.byteLength(html) + css.reduce((sum, c) => sum + readFileSync(join(DIST, c)).length, 0);
  const problems = textPageProblems(html, total);
  console.log(`${page}: ${(total / 1024).toFixed(1)} KB${problems.length ? ` — ${problems.join('; ')}` : ''}`);
  if (problems.length) failed = true;
}

if (existsSync(join(DIST, CALC_PAGE))) {
  const files = firstLoadScripts(read(CALC_PAGE), read);
  const gz = files.reduce((sum, f) => sum + gzipBytes(readFileSync(join(DIST, f))), 0);
  console.log(`${CALC_PAGE}: ${(gz / 1024).toFixed(1)} KB gzipped JS on first load (${files.length} files, limit 100 KB)`);
  if (gz > CALC_MAX) failed = true;
} else {
  console.log(`${CALC_PAGE}: not built yet — first-load JS not checked`);
}

for (const file of readdirSync(join(DIST, '_astro'))) {
  const found = modernSyntax(file, read(`_astro/${file}`));
  if (!found.length) continue;
  console.log(`${file}: older browsers can't read ${found.join(', ')}`);
  failed = true;
}

if (failed) process.exit(1);

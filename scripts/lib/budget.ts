// SPDX-License-Identifier: AGPL-3.0-or-later
// Pure helpers for scripts/check-budget.ts: the page-weight rules from the requirements.
import { gzipSync } from 'node:zlib';

const TEXT_PAGE_MAX = 50 * 1024;

/** Problems with a text page: any JavaScript at all, or 50 KB or more in total (HTML + CSS). */
export function textPageProblems(html: string, totalBytes: number): string[] {
  const problems: string[] = [];
  const scripts = html.match(/<script\b[^>]*>/gi) ?? [];
  if (scripts.length) problems.push(`ships JavaScript (${scripts.length} script tag(s)); text pages must have none`);
  if (totalBytes >= TEXT_PAGE_MAX) problems.push(`${(totalBytes / 1024).toFixed(1)} KB; text pages must stay under 50 KB`);
  return problems;
}

/**
 * Every JS file the page loads before any user action: module scripts, island component and renderer
 * URLs, and everything they import statically. Dynamic import() is lazy and not counted.
 * Paths are relative to dist (no leading slash).
 */
export function firstLoadScripts(html: string, readFile: (path: string) => string): string[] {
  const entries = [
    ...html.matchAll(/<script\b[^>]*\bsrc="\/([^"]+\.js)"/gi),
    ...html.matchAll(/\b(?:component-url|renderer-url|before-hydration-url)="\/([^"]+\.js)"/gi),
  ].map((m) => m[1]);
  const seen = new Set<string>();
  const visit = (path: string) => {
    if (seen.has(path)) return;
    seen.add(path);
    const dir = path.slice(0, path.lastIndexOf('/') + 1);
    // static: `import{a}from"./x.js"` or `import"./x.js"`; dynamic `import("./x.js")` has a parenthesis
    for (const m of readFile(path).matchAll(/\bimport\s*(?:[\w{}*\s,$]+from\s*)?["']\.\/([^"']+\.js)["']/g)) visit(dir + m[1]);
  };
  entries.forEach(visit);
  return [...seen];
}

export const gzipBytes = (s: string | Uint8Array): number => gzipSync(s, { level: 9 }).length;

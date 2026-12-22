// SPDX-License-Identifier: AGPL-3.0-or-later

export interface Change {
  date: string;
  label: string;
  /** '–' for a value we started with. */
  old: string;
  now: string;
  source: string;
}

/** The rows of the table in CHANGELOG-assumptions.md, newest first. */
export const changes = (markdown: string): Change[] =>
  [...markdown.matchAll(/^\| (\d{4}-\d{2}-\d{2}) \| (.+?) \| (.+?) \| (.+?) \| (.+?) \|\r?$/gm)].map(([, date, label, old, now, source]) => ({ date, label, old, now, source }));

/** The label of the row that the monthly refresh adds (scripts/fetch-prices.ts). */
export const PRICES = 'Stroomprijzen waarmee we rekenen';

/** The same text with one more row, on top of the table. */
export function addChange(markdown: string, c: Change): string {
  const eol = markdown.includes('\r\n') ? '\r\n' : '\n';
  const head = '|---|---|---|---|---|';
  if (!markdown.includes(head)) throw new Error('CHANGELOG-assumptions.md: no table found');
  return markdown.replace(head, () => `${head}${eol}| ${c.date} | ${c.label} | ${c.old} | ${c.now} | ${c.source} |`);
}

/** What changed since the start. Of the monthly price rows only the newest: they would push out the rest. */
export function shownChanges(markdown: string): Change[] {
  const all = changes(markdown).filter((c) => c.old !== '–');
  const newest = all.find((c) => c.label === PRICES);
  return all.filter((c) => c.label !== PRICES || c === newest);
}

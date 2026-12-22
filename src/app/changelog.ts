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

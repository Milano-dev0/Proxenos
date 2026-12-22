// SPDX-License-Identifier: AGPL-3.0-or-later
// One GitHub issue per problem: opened on the first failure, silent while it is open, closed when the check passes again.
// Run by .github/workflows/report.yml with plain Node, without npm ci: no imports from packages here.
import { execFileSync } from 'node:child_process';

export interface Report {
  title: string;
  ok: boolean;
  /** What the owner can do, in Dutch. */
  advice: string;
  runUrl: string;
  owner: string;
}

export function report({ title, ok, advice, runUrl, owner }: Report, gh: (args: string[]) => string): void {
  const open = JSON.parse(gh(['issue', 'list', '--state', 'open', '--label', 'automatisch', '--limit', '200', '--json', 'number,title'])) as { number: number; title: string }[];
  const same = open.filter((i) => i.title === title);
  if (ok) for (const i of same) gh(['issue', 'close', String(i.number), '--comment', `Opgelost: de controle slaagt weer. ${runUrl}`]);
  if (ok || same.length) return;
  gh(['label', 'create', 'automatisch', '--color', 'D93F0B', '--description', 'Gemaakt door een automatische controle', '--force']);
  const body = `${advice}\n\nWat er misging, staat hier: ${runUrl}\n\nDeze melding sluit vanzelf als de controle weer slaagt. Meer uitleg: docs/automation.md`;
  gh(['issue', 'create', '--title', title, '--body', body, '--label', 'automatisch', '--assignee', owner]); // assigning sends the email
}

if (process.argv[1]?.endsWith('report.ts')) {
  const { TITLE, OK, ADVICE, RUN_URL, OWNER } = process.env as Record<string, string>;
  report({ title: TITLE, ok: OK === 'true', advice: ADVICE, runUrl: RUN_URL, owner: OWNER }, (args) => execFileSync('gh', args, { encoding: 'utf8' }));
}

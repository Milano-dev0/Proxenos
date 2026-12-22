// SPDX-License-Identifier: AGPL-3.0-or-later
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { filesMissingSpdx } from '../scripts/check-spdx';

describe('repo hygiene', () => {
  it('every source file carries the AGPL SPDX header', () => {
    expect(filesMissingSpdx()).toEqual([]);
  });

  it('no local-only Claude/skills path is tracked', () => {
    const tracked = execSync('git ls-files', { encoding: 'utf8' }).split('\n');
    const forbidden =
      /^(CLAUDE\.md|CLAUDE\.local\.md|AGENTS\.md|\.mcp\.json|skills-lock\.json|(\.claude|\.agents|\.ponytail|\.superpowers|docs\/superpowers|\.worktrees|worktrees)\/)/;
    expect(tracked.filter((f) => forbidden.test(f))).toEqual([]);
  });
});

describe('Cloudflare Workers', () => {
  it('keeps the workers.dev test address, and only that one, out of search engines', () => {
    const rules = readFileSync('public/_headers', 'utf8').split(/\r?\n/).filter((l) => l.trim() && !l.startsWith('#'));
    const noindex = rules.flatMap((l, i) => (/^\s+X-Robots-Tag: noindex$/.test(l) ? [rules[i - 1]] : []));
    expect(noindex).toEqual(['https://:worker.:subdomain.workers.dev/*']);
  });

  it('serves the built files without any server code', () => {
    const config = JSON.parse(readFileSync('wrangler.jsonc', 'utf8').replace(/^\s*\/\/.*$/gm, '')) as Record<string, unknown>;
    expect(config).toMatchObject({ name: 'proxenos', assets: { directory: './dist' } });
    expect(config, 'preview builds fail without this block, even when it is empty').toHaveProperty('previews');
    expect(config).not.toHaveProperty('main');
  });
});

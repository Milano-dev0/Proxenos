// SPDX-License-Identifier: AGPL-3.0-or-later
import { execSync } from 'node:child_process';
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

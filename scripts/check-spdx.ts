// SPDX-License-Identifier: AGPL-3.0-or-later
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const SOURCE = /\.(ts|tsx|js|mjs|astro|css|ya?ml|sh)$/;
const HEADER = 'SPDX-License-Identifier: AGPL-3.0-or-later';

/** Tracked source files whose first 3 lines lack the AGPL SPDX header. */
export function filesMissingSpdx(): string[] {
  return execSync('git ls-files --cached --others --exclude-standard', { encoding: 'utf8' })
    .split('\n')
    .filter((f) => SOURCE.test(f))
    .filter((f) => !readFileSync(f, 'utf8').split('\n', 3).join('\n').includes(HEADER));
}

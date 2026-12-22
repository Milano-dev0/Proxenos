// SPDX-License-Identifier: AGPL-3.0-or-later
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';

// ponytail: .astro files are covered by `astro check`, not ESLint; add eslint-plugin-astro if pages grow logic
export default defineConfig(
  { ignores: ['dist/', '.astro/', '.superpowers/', '.worktrees/', 'node_modules/'] },
  tseslint.configs.recommended,
);

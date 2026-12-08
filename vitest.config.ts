// SPDX-License-Identifier: AGPL-3.0-or-later
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // one file at a time: the speed tests must measure the engine, not other test files on the same cores
  test: { include: ['tests/**/*.test.ts'], fileParallelism: false },
});

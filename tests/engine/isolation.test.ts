// SPDX-License-Identifier: AGPL-3.0-or-later
// The engine may never read tenant, partner or business config (design §5.6).
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const dir = 'src/engine';
// From M2 the allow-list adds '../config/tariffs-'.
const allowed = (spec: string) => spec.startsWith('./');

describe('engine isolation', () => {
  it('imports only from inside src/engine', () => {
    const bad: string[] = [];
    for (const f of readdirSync(dir, { recursive: true }) as string[]) {
      if (!f.endsWith('.ts')) continue;
      const src = readFileSync(join(dir, f), 'utf8');
      for (const [, spec] of src.matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)) {
        if (!allowed(spec)) bad.push(`${f}: ${spec}`);
      }
    }
    expect(bad).toEqual([]);
  });
});

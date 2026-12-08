// SPDX-License-Identifier: AGPL-3.0-or-later
// The engine may never read tenant, partner or business config (design §5.6).
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const dir = 'src/engine';
// The engine reads assumptions only from the tariffs config, never tenant, partner or business config.
const allowed = (spec: string) => spec.startsWith('./') || /^\.\.\/config\/tariffs-\d{4}$/.test(spec);

describe('engine isolation', () => {
  it('allows the tariffs config and nothing else outside the engine', () => {
    expect(allowed('../config/tariffs-2027')).toBe(true);
    expect(allowed('../config/partners')).toBe(false);
    expect(allowed('../config/tenants/default')).toBe(false);
    expect(allowed('../config/business')).toBe(false);
  });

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

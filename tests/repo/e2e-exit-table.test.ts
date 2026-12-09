import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { E2E_EXITS } from '../../tools/ci/e2e-result';

import { repoRoot as root } from './helpers/repo-root';
const read = (p: string): string => readFileSync(resolve(root, p), 'utf8');

/** Router-internal codes that never reach a builder (not in E2E_EXITS). */
const INTERNAL = new Set([75]);

const section = read('docs/PROCESS-FLOW.md').split('## 5. e2e failure paths')[1]?.split(/\n## /)[0] ?? '';
const tableCodes = new Set<number>();
for (const row of section.split('\n').filter((l) => l.startsWith('|'))) {
  const cell = row.split('|')[2] ?? '';
  for (const m of cell.matchAll(/`(\d+)`/g)) tableCodes.add(Number(m[1]));
}

describe('e2e exit table in PROCESS-FLOW.md', () => {
  it('has every E2E_EXITS code and no other', () => {
    const exits = Object.keys(E2E_EXITS).map(Number);
    expect(exits.filter((c) => !tableCodes.has(c))).toEqual([]);
    expect([...tableCodes].filter((c) => !exits.includes(c) && !INTERNAL.has(c))).toEqual([]);
  });

  it('knows every exit code used by the router files', () => {
    const files = ['e2e-route.ts', 'e2e-route-remote.ts', 'e2e-route-args.ts', 'e2e-route-lanes.ts', 'pc-decide.ts'];
    const used = new Set<number>();
    for (const f of files) {
      const src = read(`tools/ci/${f}`);
      for (const m of src.matchAll(/failStep\((\d+)/g)) used.add(Number(m[1]));
      for (const m of src.matchAll(/PcError\([^;\n]*,\s*(\d+)\)/g)) used.add(Number(m[1]));
      for (const m of src.matchAll(/EXIT[A-Z_]*\s*=\s*(\d+)/g)) used.add(Number(m[1]));
      for (const m of src.matchAll(/return (\d{2,3});/g)) used.add(Number(m[1]));
    }
    expect(used.size).toBeGreaterThan(4);
    expect([...used].filter((c) => !(c in E2E_EXITS) && !INTERNAL.has(c))).toEqual([]);
    for (const c of used) expect(tableCodes.has(c), `code ${String(c)} missing from table`).toBe(true);
  });
});

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot as root } from './helpers/repo-root';

/** docs/FUN-DESIGN.md cites `pnpm fun:report --flag`; each flag must exist in tools/sim/fun-report.ts parseArgs options. */
describe('docs fun:report flags', () => {
  it('every `pnpm fun:report --flag` in FUN-DESIGN.md is a parseArgs option', () => {
    const src = readFileSync(join(root, 'tools/sim/fun-report.ts'), 'utf8');
    const block = /options:\s*\{([\s\S]*?)\n\s*\},\n\s*\}\);/.exec(src)?.[1] ?? '';
    const known = new Set([...block.matchAll(/'?([a-z][a-z-]*)'?\s*:\s*\{\s*type:/g)].map((m) => m[1]));
    expect(known.has('ruleset') && known.has('json')).toBe(true);
    const doc = readFileSync(join(root, 'docs/FUN-DESIGN.md'), 'utf8');
    const unknown: string[] = [];
    for (const line of doc.split('\n')) {
      for (const cmd of line.matchAll(/pnpm fun:report((?:\s+(?:--[a-z][a-z-]*|[^\s`]+))*)/g)) {
        for (const f of (cmd[1] ?? '').matchAll(/--([a-z][a-z-]*)/g)) {
          if (!known.has(f[1])) unknown.push(`--${f[1] ?? ''}`);
        }
      }
    }
    expect(unknown).toEqual([]);
  });
});

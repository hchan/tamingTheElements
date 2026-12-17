import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (p: string): string => readFileSync(p, 'utf8');
const doc = read('docs/BALANCE.md');
const pkg = JSON.parse(read('package.json')) as { scripts: Record<string, string> };

describe('docs/BALANCE.md process claims', () => {
  it('names the sim:match, balance:compare and balance:record commands, and they exist', () => {
    for (const name of ['sim:match', 'balance:compare', 'balance:record']) {
      expect(doc, `${name} in doc`).toContain(`pnpm ${name}`);
      expect(pkg.scripts[name], `${name} in package.json`).toBeTruthy();
    }
    expect(pkg.scripts['sim:match']).toContain('tools/sim/run-match.ts');
    expect(doc).toContain('tools/sim/run-match.ts');
  });

  it('names flags that the sim tools parse', () => {
    const match = read('tools/sim/run-match.ts');
    const balance = read('tools/sim/balance.ts');
    for (const f of ['--tournament', '--json']) {
      expect(doc, `${f} in doc`).toContain(f);
      expect(match, `${f} in run-match.ts`).toContain(f);
    }
    for (const f of ['--ruleset', '--out', '--tolerance']) {
      expect(doc, `${f} in doc`).toContain(f);
      expect(balance, `${f} in balance.ts`).toContain(f);
    }
    expect(pkg.scripts['balance:record']).toContain('--record');
  });

  it('names baseline files that exist', () => {
    const paths = [...doc.matchAll(/tests\/fixtures\/balance\/[\w.-]+\.json/g)].map((m) => m[0]);
    expect(paths).toContain('tests/fixtures/balance/baseline.json');
    for (const p of new Set(paths)) expect(existsSync(p), p).toBe(true);
  });

  it('states the default tolerance and tournament parameters the tool uses', () => {
    const balance = read('tools/sim/balance.ts');
    expect(balance).toContain('DEFAULT_TOLERANCE = 0.05');
    expect(doc).toContain('exits 1 when any race moves by more than 5 percentage points');
    expect(balance).toMatch(/FULL_PARAMS[\s\S]*seeds: 16/);
    expect(doc).toContain('66 pairings x 16 seeds = 1056 matches');
  });
});

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { hasLoopTests, rescaleTrimmed } from '../../tools/ci/e2e-durations';
import { countTests, type Durations } from '../../tools/ci/touched-specs';

const durations = JSON.parse(readFileSync(join(process.cwd(), 'tools/ci/e2e-durations.json'), 'utf8')) as Durations;

describe('e2e-durations recorded test counts', () => {
  it('a loop-free spec never records more tests than its source declares (a trimmed spec must not rank as slow)', () => {
    const bad: string[] = [];
    for (const [spec, v] of Object.entries(durations.specs)) {
      let src: string;
      try { src = readFileSync(join(process.cwd(), 'tests/e2e', spec), 'utf8'); } catch { continue; }
      if (hasLoopTests(src)) continue;
      const n = countTests(src);
      if (v.tests > n) bad.push(`${spec}: recorded ${String(v.tests)} tests (${String(v.sec)} s), source has ${String(n)}`);
    }
    expect(bad, 'run: corepack pnpm e2e:durations -- --sync-src --write').toEqual([]);
  });

  it('rescaleTrimmed scales sec and tests of a trimmed loop-free spec and leaves loop specs alone', () => {
    const d: Durations = { schema: 1, source: 's', sha: 'a', recordedAt: 'x', smoke: { sec: 1, tests: 1 }, specs: { 'a.spec.ts': { sec: 100, tests: 10, srcTests: 2 }, 'b.spec.ts': { sec: 100, tests: 10, srcTests: 2 } } };
    const out = rescaleTrimmed(d, () => 2, (s) => s === 'b.spec.ts');
    expect(out.specs['a.spec.ts']).toMatchObject({ sec: 20, tests: 2 });
    expect(out.specs['b.spec.ts']).toMatchObject({ sec: 100, tests: 10 });
  });

  it('hasLoopTests spots for and forEach', () => {
    expect(hasLoopTests('for (const x of y) { test(x, () => {}); }')).toBe(true);
    expect(hasLoopTests('A.forEach((a) => test(a, () => {}));')).toBe(true);
    expect(hasLoopTests("test('a', () => {});")).toBe(false);
  });
});

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot as ROOT } from './helpers/repo-root';

const adr = readFileSync(join(ROOT, 'docs/adr/0018-colocated-unit-tests.md'), 'utf8');

function walk(dir: string, out: string[] = []): string[] {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

describe('ADR-0018 colocated unit tests', () => {
  it('is accepted', () => {
    expect(adr).toMatch(/^Status: accepted$/m);
  });

  it('a real module has its test beside it (foo.ts, foo.test.ts)', () => {
    expect(existsSync(join(ROOT, 'src/core/board/board.ts'))).toBe(true);
    expect(existsSync(join(ROOT, 'src/core/board/board.test.ts'))).toBe(true);
  });

  it('colocated tests exist in many src folders', () => {
    const tests = walk(join(ROOT, 'src')).filter((f) => f.endsWith('.test.ts'));
    expect(tests.length).toBeGreaterThan(200);
    const dirs = new Set(tests.map((f) => f.slice(0, f.lastIndexOf('/'))));
    expect(dirs.size).toBeGreaterThan(20);
  });

  it('a large share of src unit tests sit beside a same-named module (foo.test.ts or foo.dom.test.ts; the rest are split files like foo-b.test.ts)', () => {
    const tests = walk(join(ROOT, 'src')).filter((f) => f.endsWith('.test.ts'));
    const paired = tests.filter((f) => existsSync(f.replace(/(\.dom)?\.test\.ts$/, '.ts')));
    expect(paired.length / tests.length).toBeGreaterThan(0.4);
  });

  it('the cross-cutting suites named by the ADR live under tests/', () => {
    for (const d of ['repo', 'legacy', 'e2e']) expect(existsSync(join(ROOT, 'tests', d)), d).toBe(true);
    expect(readdirSync(join(ROOT, 'tests/fixtures/replays')).some((f) => f.endsWith('.replay.json'))).toBe(true);
  });
});

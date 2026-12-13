import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { caseTitles, droppedCases } from '../../tools/ci/dropped-test-cases';

const BASE = ["it('a', () => {});", "  it.fails('b', () => {});", 'test("c", () => {});'].join('\n');

describe('droppedCases', () => {
  it('lists titles', () => {
    expect(caseTitles(BASE)).toEqual(['a', 'b', 'c']);
  });
  it('flags a case lost in a conflict resolution', () => {
    expect(droppedCases(BASE, "it('a', () => {});\ntest(\"c\", () => {});")).toEqual(['b']);
  });
  it('does not flag added cases or a reorder', () => {
    expect(droppedCases(BASE, `it('new', () => {});\n${BASE}`)).toEqual([]);
    expect(droppedCases(BASE, [...BASE.split('\n')].reverse().join('\n'))).toEqual([]);
  });
  it('flags a lost duplicate title', () => {
    expect(droppedCases("it('x', f);\nit('x', f);", "it('x', f);")).toEqual(['x']);
  });
});

describe('dropped-test-cases in a temporary git repo', () => {
  const root = process.cwd();
  const tsx = join(root, 'node_modules/.bin/tsx');
  const script = join(root, 'tools/ci/dropped-test-cases.ts');
  const TWO = "it('one', () => {});\nit('two', () => {});\n";

  function git(cwd: string, ...args: string[]): void {
    execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd, stdio: 'pipe', timeout: 60_000 });
  }
  function scenario(change: (dir: string) => void): { status: number | null; out: string } {
    mkdirSync(join(root, '.scratch'), { recursive: true });
    const dir = mkdtempSync(join(root, '.scratch', 'dtc-'));
    try {
      git(dir, 'init', '-q', '-b', 'main');
      mkdirSync(join(dir, 'tests'));
      writeFileSync(join(dir, 'tests/a.test.ts'), TWO);
      git(dir, 'add', '-A');
      git(dir, 'commit', '-q', '-m', 'base');
      git(dir, 'checkout', '-q', '-b', 'topic');
      change(dir);
      git(dir, 'add', '-A');
      git(dir, 'commit', '-q', '-m', 'change');
      const r = spawnSync(tsx, [script, 'main', 'topic'], { cwd: dir, encoding: 'utf8', timeout: 60_000 });
      return { status: r.status, out: r.stdout };
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }

  it('flags every case of a deleted test file', () => {
    const r = scenario((d) => {
      rmSync(join(d, 'tests/a.test.ts'));
    });
    expect(r.status).toBe(1);
    expect(r.out.trim().split('\n').sort()).toEqual(['DROPPED tests/a.test.ts: one', 'DROPPED tests/a.test.ts: two']);
  });
  it('flags a case lost in a renamed file, naming the new path', () => {
    const r = scenario((d) => {
      git(d, 'mv', 'tests/a.test.ts', 'tests/b.test.ts');
      writeFileSync(join(d, 'tests/b.test.ts'), "it('one', () => {});\n// it('two')\n");
    });
    expect(r.status).toBe(1);
    expect(r.out.trim().split('\n')).toEqual(['DROPPED tests/b.test.ts: two']);
  });
  it('accepts a split into new files with the same titles', () => {
    const r = scenario((d) => {
      rmSync(join(d, 'tests/a.test.ts'));
      writeFileSync(join(d, 'tests/x.test.ts'), "it('one', () => {});\n");
      writeFileSync(join(d, 'tests/y.test.ts'), "it('two', () => {});\n");
    });
    expect(r.status).toBe(0);
    expect(r.out).toBe('');
  });
});

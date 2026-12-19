import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { gitInit } from './helpers/git-fixture';

const SCRIPT = resolve(__dirname, '../../tools/ci/mq-add-identity-precheck.ts');
const TSX = resolve(__dirname, '../../node_modules/.bin/tsx');
const SCRATCH = resolve(__dirname, '../../.scratch');

/** Fixture repo: `main` with one commit, branch `b` adding one file. */
function setup(path: string, text: string): string {
  mkdirSync(SCRATCH, { recursive: true });
  const dir = mkdtempSync(join(SCRATCH, 'mqid-'));
  gitInit(dir, ['-b', 'main']);
  const g = (...a: string[]): void => void execFileSync('git', a, { cwd: dir, stdio: 'ignore', timeout: 30_000 });
  writeFileSync(join(dir, 'README'), 'x');
  g('add', '.');
  g('commit', '-q', '-m', 'base');
  g('checkout', '-q', '-b', 'b');
  mkdirSync(join(dir, 'tests/repo'), { recursive: true });
  writeFileSync(join(dir, path), text);
  g('add', '.');
  g('commit', '-q', '-m', 'add');
  return dir;
}
function run(dir: string): { status: number | null; err: string } {
  const r = spawnSync(TSX, [SCRIPT, 'b'], { cwd: dir, encoding: 'utf8', timeout: 60_000 });
  return { status: r.status, err: r.stderr };
}

describe('mq-add-identity-precheck', () => {
  it('refuses a new test that runs git init without the identity helper (exit 3)', () => {
    const r = run(setup('tests/repo/x.test.ts', "git('init', '-q')"));
    expect(r.status).toBe(3);
    expect(r.err).toContain('mq-add: refuse b: tests/repo/x.test.ts runs git init without the identity helper');
  });
  it('passes a test that uses the helper', () => {
    expect(run(setup('tests/repo/x.test.ts', "import './helpers/git-fixture'; git('init')")).status).toBe(0);
  });
  it('ignores a non-test file', () => {
    expect(run(setup('tests/repo/notes.ts', "git('init', '-q')")).status).toBe(0);
  });
});

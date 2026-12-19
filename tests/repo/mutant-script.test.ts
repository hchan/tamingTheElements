// tools/dev/mutant.ts on a tiny fixture module in a temp git repo under .scratch/: one killed mutant, one survivor, file restored in both.
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const ROOT = resolve(__dirname, '../..');
const TSX = join(ROOT, 'node_modules/.bin/tsx');
const SCRIPT = join(ROOT, 'tools/dev/mutant.ts');
const SRC = 'export const add = (a, b) => a + b;\nexport const unused = 1;\n';
const CHECK = "import { add } from './mod.mjs';\nif (add(2, 3) !== 5) process.exit(1);\n";

let dir = '';

function git(...a: string[]): void {
  execFileSync('git', a, { cwd: dir, stdio: 'ignore', timeout: 30_000 });
}
function mutant(...a: string[]) {
  return spawnSync(TSX, [SCRIPT, ...a], {
    cwd: dir,
    encoding: 'utf8',
    timeout: 60_000,
    env: { ...process.env, MUTANT_RUNNER: 'node' },
  });
}

describe('tools/dev/mutant.ts', () => {
  beforeAll(() => {
    mkdirSync(join(ROOT, '.scratch'), { recursive: true });
    dir = mkdtempSync(join(ROOT, '.scratch/mutant-test-'));
    git('init', '-q');
    writeFileSync(join(dir, 'mod.mjs'), SRC);
    writeFileSync(join(dir, 'check.mjs'), CHECK);
    git('add', '.');
    git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '-m', 'fixture');
  });
  afterAll(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it('KILLED (exit 0) when the tests fail, file restored', () => {
    const r = mutant('mod.mjs', 's/a \\+ b/a - b/', 'check.mjs');
    expect(r.stdout).toContain('KILLED');
    expect(r.status).toBe(0);
    expect(readFileSync(join(dir, 'mod.mjs'), 'utf8')).toBe(SRC);
  });

  it('SURVIVED (exit 1) when the tests pass, file restored', () => {
    const r = mutant('mod.mjs', 's/unused = 1/unused = 2/', 'check.mjs');
    expect(r.stdout).toContain('SURVIVED');
    expect(r.status).toBe(1);
    expect(readFileSync(join(dir, 'mod.mjs'), 'utf8')).toBe(SRC);
  });

  it('errors (exit 2) when the expression changes nothing', () => {
    const r = mutant('mod.mjs', 's/nomatch/x/', 'check.mjs');
    expect(r.status).toBe(2);
    expect(readFileSync(join(dir, 'mod.mjs'), 'utf8')).toBe(SRC);
  });

  it('rejects unknown flags', () => {
    expect(mutant('--bogus').status).toBe(2);
  });
});

// tools/dev/mutant.ts argument parsing, sed failure, runner plumbing and restore, on a fixture git repo under .scratch/ (never real sources).
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const ROOT = resolve(__dirname, '../..');
const TSX = join(ROOT, 'node_modules/.bin/tsx');
const SCRIPT = join(ROOT, 'tools/dev/mutant.ts');
const SRC = 'export const v = 1;\n';
// Runner stand-in: records its argv and the (mutated) module, then exits with the code in RUNNER_EXIT.
const RUNNER =
  "const fs = require('fs');\n" +
  "fs.writeFileSync('argv.json', JSON.stringify(process.argv.slice(2)));\n" +
  "fs.writeFileSync('seen.txt', fs.readFileSync('mod.mjs', 'utf8'));\n" +
  'process.exit(Number(process.env.RUNNER_EXIT || 0));\n';

let dir = '';

function git(...a: string[]): void {
  execFileSync('git', a, { cwd: dir, stdio: 'ignore', timeout: 30_000 });
}
function run(args: string[], env: Record<string, string> = {}) {
  return spawnSync(TSX, [SCRIPT, ...args], {
    cwd: dir,
    encoding: 'utf8',
    timeout: 60_000,
    env: { ...process.env, MUTANT_RUNNER: 'node runner.cjs', ...env },
  });
}
const mod = (): string => readFileSync(join(dir, 'mod.mjs'), 'utf8');

describe('tools/dev/mutant.ts', () => {
  beforeAll(() => {
    mkdirSync(join(ROOT, '.scratch'), { recursive: true });
    dir = mkdtempSync(join(ROOT, '.scratch/dev-mutant-test-'));
    git('init', '-q');
    writeFileSync(join(dir, 'mod.mjs'), SRC);
    writeFileSync(join(dir, 'runner.cjs'), RUNNER);
    git('add', '.');
    git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '-m', 'fixture');
  });
  afterAll(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it.each([[[]], [['mod.mjs']], [['mod.mjs', 's/1/2/']]])('usage error (exit 2) with too few arguments %j', (args) => {
    const r = run(args);
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('usage: pnpm mutant');
    expect(mod()).toBe(SRC);
  });

  it('rejects a flag anywhere in the arguments, before touching the file', () => {
    const r = run(['mod.mjs', 's/1/2/', 'a.test.ts', '--watch']);
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('unknown flag');
    expect(mod()).toBe(SRC);
  });

  it('exit 2 when sed rejects the expression, file untouched', () => {
    const r = run(['mod.mjs', 's/(/x/', 'a.test.ts']);
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('sed failed');
    expect(mod()).toBe(SRC);
  });

  it('runs the mutated file through MUTANT_RUNNER with every test file appended, then restores', () => {
    const r = run(['mod.mjs', 's/1/2/', 'a.test.ts', 'b.test.ts'], { RUNNER_EXIT: '1' });
    expect(r.stdout).toContain('KILLED');
    expect(r.status).toBe(0);
    expect(JSON.parse(readFileSync(join(dir, 'argv.json'), 'utf8'))).toEqual(['a.test.ts', 'b.test.ts']);
    expect(readFileSync(join(dir, 'seen.txt'), 'utf8')).toBe('export const v = 2;\n');
    expect(mod()).toBe(SRC);
  });

  it('SURVIVED (exit 1) only when the runner exits 0', () => {
    const r = run(['mod.mjs', 's/1/2/', 'a.test.ts'], { RUNNER_EXIT: '0' });
    expect(r.stdout).toContain('SURVIVED');
    expect(r.status).toBe(1);
    expect(mod()).toBe(SRC);
  });

  it('a runner that cannot start is exit 2 (not a kill), file restored', () => {
    const r = run(['mod.mjs', 's/1/2/', 'a.test.ts'], { MUTANT_RUNNER: 'definitely-not-a-command-xyz' });
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('could not start the test runner');
    expect(r.stdout).not.toContain('KILLED');
    expect(r.stdout).not.toContain('SURVIVED');
    expect(mod()).toBe(SRC);
  });
});

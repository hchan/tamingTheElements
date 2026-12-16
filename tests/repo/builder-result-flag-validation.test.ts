import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { gitInit } from './helpers/git-fixture';

// Run the CLI inside a fixture repo so the real .scratch/builder-result.txt is never touched.
const SCRATCH = resolve(__dirname, '../../.scratch');
const TSX = resolve('node_modules/.bin/tsx');
const CLI = resolve('tools/ci/builder-result.ts');
let fixture = '';
beforeAll(() => {
  mkdirSync(SCRATCH, { recursive: true });
  fixture = mkdtempSync(join(SCRATCH, 'builder-result-flags-'));
  const env = { ...process.env, GIT_CEILING_DIRECTORIES: SCRATCH };
  gitInit(fixture, ['-b', 'main'], env);
  execFileSync('git', ['commit', '-q', '--allow-empty', '-m', 'fixture'], { cwd: fixture, env, stdio: 'ignore', timeout: 60_000 });
});
afterAll(() => { rmSync(fixture, { recursive: true, force: true }); });

const run = (...args: string[]) => spawnSync(TSX, [CLI, ...args], { encoding: 'utf8', cwd: fixture, timeout: 120_000, env: { ...process.env, GIT_CEILING_DIRECTORIES: SCRATCH } });

describe('builder:result flag validation', () => {
  it('a nonexistent --e2e-result path prints a one-line error and exits 2, no stack trace', () => {
    const r = run('--gate', 'skipped', '--reason', 'test', '--exit', '0', '--failing-first', 't', 'n/a', 'test', '--e2e-result', '.scratch/nope/missing.json');
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('--e2e-result .scratch/nope/missing.json: cannot read');
    expect(r.stderr).not.toContain('ENOENT');
    expect(r.stderr).not.toContain('    at ');
  });
  it('an unknown --flag exits 2 with usage', () => {
    const r = run('--gate', 'skipped', '--reason', 'test', '--exit', '0', '--failing-first', 't', 'n/a', 'test', '--bogus', 'x');
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('unknown flag --bogus');
    expect(r.stderr).toContain('usage: tsx tools/ci/builder-result.ts');
  });
  it('every known flag still works', () => {
    const r = run('--gate', 'skipped', '--reason', 'merge:queue runs gate:fast', '--exit', '0', '--followups', 'none', '--e2e', 'none', '--gate-log', 'none', '--failing-first', 't', 'n/a', 'test');
    expect(r.status).toBe(0);
  });
});

import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { timeoutGuardViolations } from '../../tools/ci/timeout-guard-scan';
import { gitInit } from './helpers/git-fixture';
import { scratchDir } from './helpers/scratch-root';

const GUARD = resolve('tools/ci/mq-add-guard.ts');
const dirs: string[] = [];
afterAll(() => { for (const d of dirs) rmSync(d, { recursive: true, force: true }); });

const git = (cwd: string, ...a: string[]): string => execFileSync('git', a, { cwd, encoding: 'utf8', timeout: 60_000 });
const write = (repo: string, f: string, lines: string[]): void => {
  mkdirSync(dirname(join(repo, f)), { recursive: true });
  writeFileSync(join(repo, f), `${lines.join('\n')}\n`);
};
// Built from pieces so this file's own scans (spawn-timeout-guard, no-low-test-timeouts) do not match the samples.
const LOW = ['  }, ', '60_000', ');'].join('');
const BARE = ['spawn', 'Sync', "('git', ['status']);"].join('');

/** A fixture repo on `main` (with a vitest.config.ts) plus a branch `b` that adds one test file. Returns the guard's exit and stderr. */
function runChecks(body: string[]): { rc: number | null; err: string } {
  const repo = scratchDir('mq-tg-');
  dirs.push(repo);
  gitInit(repo, ['-b', 'main']);
  write(repo, 'vitest.config.ts', ['const TEST_TIMEOUT_MS = 240_000;']);
  git(repo, 'add', '-A');
  git(repo, 'commit', '-q', '-m', 'base');
  git(repo, 'checkout', '-q', '-b', 'b');
  write(repo, 'tests/repo/x.test.ts', body);
  git(repo, 'add', '-A');
  git(repo, 'commit', '-q', '-m', 'add test (x)');
  git(repo, 'checkout', '-q', 'main');
  // cwd is this worktree, not the fixture, so the eslint/vitest part (own worktree only) is skipped.
  const r = spawnSync('corepack', ['pnpm', '-s', 'exec', 'tsx', GUARD, 'checks', 'b', repo], { encoding: 'utf8', timeout: 120_000 });
  return { rc: r.status, err: r.stderr };
}

describe('mq-add timeout guards', () => {
  it('refuses a branch whose test file has a low override and an untimed spawn, with file:line and rule', () => {
    const r = runChecks(["it('x', () => {", '  expect(1).toBe(1);', LOW, BARE]);
    expect(r.rc).toBe(78);
    expect(r.err).toContain('tests/repo/x.test.ts:3 no-low-test-timeouts');
    expect(r.err).toContain('tests/repo/x.test.ts:3 test-timeout-floor');
    expect(r.err).toContain('tests/repo/x.test.ts:4 spawn-timeout-guard');
  });

  it('passes a clean branch', () => {
    const r = runChecks(["it('x', () => {", '  expect(1).toBe(1);', '});']);
    expect(r.rc).toBe(0);
  });

  it('timeoutGuardViolations skips non-test paths and the spawn rule outside tests/repo', () => {
    expect(timeoutGuardViolations('tools/ci/x.ts', BARE, 240_000)).toEqual([]);
    expect(timeoutGuardViolations('tests/e2e/x.test.ts', BARE, 240_000)).toEqual([]);
    expect(timeoutGuardViolations('tests/repo/x.test.ts', BARE, 240_000)).toHaveLength(1);
  });
});

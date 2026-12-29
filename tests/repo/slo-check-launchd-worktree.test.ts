import { execFileSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { launchdReds } from '../../tools/ci/slo-check';
import { gitInit } from './helpers/git-fixture';

/**
 * The launchd verdict must not depend on the checkout slo:check runs in: installed plists name the main checkout. The fixture's main checkout
 * holds a stub tsx and a stub install check (never the real launchctl) that reports one real stale job.
 */
let root = '';
let main = '';
let worktree = '';
const STALE = 'dev.tte.fixture-job stale';

beforeEach(() => {
  const scratch = resolve(import.meta.dirname, '../../.scratch');
  mkdirSync(scratch, { recursive: true });
  root = mkdtempSync(join(scratch, 'slo-launchd-'));
  main = join(root, 'main');
  worktree = join(root, 'wt');
  mkdirSync(join(main, 'node_modules', '.bin'), { recursive: true });
  mkdirSync(join(main, 'tools', 'ci'), { recursive: true });
  gitInit(main, ['-b', 'main']);
  execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '--allow-empty', '-m', 'init'], { cwd: main, timeout: 60_000 });
  execFileSync('git', ['worktree', 'add', '-q', '-b', 'side', worktree], { cwd: main, timeout: 60_000 });
  const tsx = join(main, 'node_modules', '.bin', 'tsx');
  // Runs fixture scripts only: a checkout that hands it a real script gets exit 1, never a shell run of TypeScript.
  writeFileSync(tsx, `#!/bin/sh\ncase "$1" in '${main}'/*) exec /bin/sh "$@" ;; esac\nexit 1\n`);
  chmodSync(tsx, 0o755);
  writeFileSync(join(main, 'tools', 'ci', 'nightly-install.ts'), `echo "RED nightly-install: ${STALE}"\nexit 3\n`);
});
afterEach(() => { rmSync(root, { recursive: true, force: true }); });

it('reports the same jobs from a worktree as from the main checkout, a real stale one included', () => {
  expect(launchdReds(main)).toEqual([STALE]);
  expect(launchdReds(worktree)).toEqual([STALE]);
});

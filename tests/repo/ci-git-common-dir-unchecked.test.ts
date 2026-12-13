import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { main as knownRedMain } from '../../tools/ci/known-red';
import { main as redQueueMain } from '../../tools/ci/e2e-red-queue';

// A path that is not a directory makes `git rev-parse` fail without touching a real repo.
const notRepo = resolve('.scratch', 'ci-git-common-dir-unchecked', 'does-not-exist');

afterEach(() => {
  process.exitCode = undefined;
  vi.restoreAllMocks();
});

describe('git common dir failure is an error, never a relative tte-gate (ci-git-common-dir-unchecked)', () => {
  it('known-red close exits 1 with a stderr message', () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    knownRedMain(['close'], notRepo);
    expect(process.exitCode).toBe(1);
    expect(err.mock.calls.flat().join(' ')).toContain('git common dir');
    expect(log).not.toHaveBeenCalled();
    expect(existsSync(join(process.cwd(), 'tte-gate'))).toBe(false);
  });

  it('e2e-red-queue exits 1 with a stderr message and writes no state', async () => {
    const err = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    const code = await redQueueMain(['add', 'tests/e2e/a.spec.ts@abc'], notRepo);
    expect(code).toBe(1);
    expect(err.mock.calls.flat().join(' ')).toContain('git common dir');
    expect(existsSync(join(process.cwd(), 'tte-gate'))).toBe(false);
  });
});

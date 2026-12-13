// tools/oracle/restore.ts must validate argv before its rmSync, and report a failed spawn without a TypeError.
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { repoRoot } from '../../tools/repo-root';
import { main, type RestoreDeps } from '../../tools/oracle/restore';

let dir: string;
let sentinel: string;
beforeEach(() => {
  dir = mkdtempSync(join(repoRoot, '.scratch', 'oracle-restore-argv-'));
  sentinel = join(dir, 'sentinel.txt');
  writeFileSync(sentinel, 'keep');
});
afterEach(() => {
  vi.restoreAllMocks();
  rmSync(dir, { recursive: true, force: true });
});

function deps(over: Partial<RestoreDeps> = {}): RestoreDeps {
  return {
    env: { TTE_ORACLE_DIR: dir },
    verifyTag: () => true,
    spawn: () => ({ status: 0, stdout: Buffer.alloc(0), stderr: Buffer.alloc(0) }),
    exists: () => false,
    rm: (p) => {
      rmSync(p, { recursive: true, force: true });
    },
    mkdir: () => undefined,
    ...over,
  };
}

function run(argv: string[], d: RestoreDeps): number {
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  const exit = vi.spyOn(process, 'exit').mockImplementation(((c?: number) => {
    throw new Error(`exit ${String(c)}`);
  }) as never);
  try {
    return main(argv, d);
  } catch (e) {
    const m = /^exit (\d+)$/.exec((e as Error).message);
    if (!m) throw e;
    expect(exit).toHaveBeenCalled();
    return Number(m[1]);
  }
}

describe('oracle:restore argv', () => {
  it.each(['--help', '-h'])('%s exits 0 and leaves the output dir alone', (flag) => {
    expect(run([flag], deps())).toBe(0);
    expect(readFileSync(sentinel, 'utf8')).toBe('keep');
  });

  it('an unknown argument exits 2 and leaves the output dir alone', () => {
    expect(run(['--bogus'], deps())).toBe(2);
    expect(existsSync(sentinel)).toBe(true);
  });
});

describe('oracle:restore spawn failure', () => {
  it('git that cannot spawn exits 1 with the error message, no TypeError', () => {
    const d = deps({ spawn: () => ({ status: null, stdout: null, stderr: null, error: new Error('spawn git ENOENT') }) });
    const err = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(main([], d)).toBe(1);
    expect(String(err.mock.calls[0]?.[0])).toContain('spawn git ENOENT');
  });

  it('a null status with null stderr still exits 1 with a clear message', () => {
    const d = deps({ spawn: () => ({ status: null, stdout: null, stderr: null }) });
    const err = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(main([], d)).toBe(1);
    expect(String(err.mock.calls[0]?.[0])).toContain('git archive');
  });
});

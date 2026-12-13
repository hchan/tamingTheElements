import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { greenRunsWithCorrupt, main } from '../../tools/ci/known-red';
import { gitInit } from './helpers/git-fixture';
import { fakeSha } from './helpers/fake-sha';

const SHA = fakeSha('a');
const valid = JSON.stringify({ state: 'pass', sha: SHA, finishedAt: '2026-12-01T00:00:00Z' });
const dir = resolve('.scratch', 'known-red-history-test');

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
  process.exitCode = undefined;
});

function repoWith(history: 'dir' | 'corrupt' | 'valid'): string {
  mkdirSync(dir, { recursive: true });
  gitInit(dir);
  mkdirSync(join(dir, 'tools', 'ci'), { recursive: true });
  writeFileSync(join(dir, 'tools', 'ci', 'known-red.json'), '{"entries":[]}\n');
  const gate = join(dir, '.git', 'tte-gate');
  mkdirSync(gate, { recursive: true });
  const f = join(gate, 'nightly-history.jsonl');
  if (history === 'dir') mkdirSync(f);
  else writeFileSync(f, history === 'corrupt' ? '{x\n{y\n' : valid + '\n');
  return dir;
}

describe('known-red close history', () => {
  it('counts corrupt lines', () => {
    const r = greenRunsWithCorrupt(['{x', '', valid]);
    expect(r.corrupt).toBe(2);
    expect(r.passes).toHaveLength(1);
  });

  it('exits 1 when the history file cannot be read', () => {
    main(['close'], repoWith('dir'));
    expect(process.exitCode).toBe(1);
  });

  it('exits 1 when every history line is corrupt', () => {
    main(['close'], repoWith('corrupt'));
    expect(process.exitCode).toBe(1);
  });

  it('valid history leaves the exit code alone', () => {
    main(['close'], repoWith('valid'));
    expect(process.exitCode).toBeUndefined();
  });

  it.each([
    [['close', '--rerun', 'x']],
    [['close', '--bogus']],
    [['close', '--rerun-', 'x', SHA, '2026-12-01T00:00:00Z']],
    [['close', '--rerun', 'x', SHA, 'not-a-time']],
    [['close', '--rerun', 'x', SHA, '2026-12-01T00:00:00Z', 'extra']],
    [['close', 'extra']],
  ])('rejects bad close args %j with exit 2', (argv) => {
    main(argv, repoWith('valid'));
    expect(process.exitCode).toBe(2);
  });

  it('accepts a valid rerun', () => {
    main(['close', '--rerun', 'x.spec.ts', SHA, '2026-12-01T00:00:00Z'], repoWith('valid'));
    expect(process.exitCode).toBeUndefined();
  });
});

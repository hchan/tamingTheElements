import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readRuns } from '../../tools/ci/run-ledger';
import { pushStatusPath, recordEarlyExit } from '../../tools/ci/nightly-push';
import { fakeSha } from './helpers/fake-sha';

const hooks = vi.hoisted(() => ({ throwNext: false }));
vi.mock('../../tools/ci/run-ledger', async (orig) => {
  const real = await orig<typeof import('../../tools/ci/run-ledger')>();
  return {
    ...real,
    appendRun: (dir: string, row: Parameters<typeof real.appendRun>[1]) => {
      if (hooks.throwNext) throw new Error('boom');
      real.appendRun(dir, row, 'darwin');
    },
  };
});

const SHA = fakeSha('d');
const NB = '2026-11-30T02:00:00.000Z';

describe('push dual-writes the run ledger', () => {
  let dir: string;
  beforeEach(() => { hooks.throwNext = false; mkdirSync('.scratch', { recursive: true }); dir = mkdtempSync(join(resolve('.scratch'), 'dual-write-')); });
  afterEach(() => { rmSync(dir, { recursive: true, force: true }); });
  const deps = () => ({ statusDir: dir, now: () => new Date('2026-11-30T02:05:00Z'), out: () => undefined });

  it('appends one push row with pushed and blockers beside the status file', () => {
    recordEarlyExit(deps(), SHA, 'lock held', NB);
    const rows = readRuns(dir);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ v: 1, kind: 'push', machine: 'mac', sha: SHA, pushed: false, blockers: ['lock held'], verdict: 'not-run' });
    expect(JSON.parse(readFileSync(pushStatusPath(dir), 'utf8'))).toMatchObject({ pushed: false, blockers: ['lock held'] });
  });

  it('an appendRun that throws leaves the status file identical and logs one stderr line', () => {
    recordEarlyExit(deps(), SHA, 'lock held', NB);
    const good = readFileSync(pushStatusPath(dir), 'utf8');
    rmSync(pushStatusPath(dir));
    hooks.throwNext = true;
    const err = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    expect(() => { recordEarlyExit(deps(), SHA, 'lock held', NB); }).not.toThrow();
    expect(readFileSync(pushStatusPath(dir), 'utf8')).toBe(good);
    expect(err.mock.calls.filter((c) => String(c[0]).startsWith('run-ledger: append failed'))).toHaveLength(1);
    err.mockRestore();
    expect(readRuns(dir)).toHaveLength(1);
  });
});

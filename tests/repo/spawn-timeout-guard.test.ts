import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { timeoutsAtOrAbove, unboundedSpawns } from '../../tools/ci/timeout-guard-scan';
import { TEST_TIMEOUT_MS } from '../../vitest.config';

const root = resolve(import.meta.dirname, '../..');

// A tests/repo test that spawns a child process without a `timeout` option blocks its vitest worker for as long as the child
// hangs (hook-hardening took 845 s on the PC gate and only then reported the 240 s test timeout). Every spawn call must pass
// `timeout: <ms>` below TEST_TIMEOUT_MS, so a hung child fails fast and names itself. A call whose options are built elsewhere
// can carry a `spawn-timeout-ok: <why>` comment inside the call. Async spawn/execFile calls are covered too (long-lived servers killed in afterEach carry `spawn-timeout-ok`). Sync offenders: none; async offenders are in ASYNC_OFFENDERS (file -> unbounded calls, measured 2026-12-14): do not add to it, add a timeout.
const ASYNC_OFFENDERS: Record<string, number> = {
};

describe('spawn timeout guard', () => {
  it('flags a bare spawnSync fixture', () => {
    expect(unboundedSpawns("spawnSync('sh', ['x.sh'], { encoding: 'utf8' });")).toHaveLength(1);
    expect(unboundedSpawns("execFileSync('git', ['status']);")).toHaveLength(1);
    expect(unboundedSpawns("spawn('sh', ['x']);")).toHaveLength(1);
    expect(unboundedSpawns("execFile('git', ['status'], cb);")).toHaveLength(1);
    expect(unboundedSpawns("spawn('sh', ['x'], { timeout: 30_000 });")).toEqual([]);
    expect(unboundedSpawns("spawn('node', ['srv'], { stdio: 'ignore' /* spawn-timeout-ok: killed in afterEach */ });")).toEqual([]);
    expect(unboundedSpawns("child.spawnSync('x', { timeout: 1 }); spawn('a', { timeout: 1 });")).toEqual([]);
    expect(unboundedSpawns("spawnSync('sh', ['x.sh'], { timeout: 60_000 });")).toEqual([]);
    expect(unboundedSpawns("execFileSync('git', ['log', String(n)], { cwd, timeout: 30_000 });")).toEqual([]);
    expect(timeoutsAtOrAbove('{ timeout: 300_000 }', TEST_TIMEOUT_MS)).toEqual(['300000']);
  });

  it('no tests/repo spawn call lacks a timeout ', () => {
    const files = execFileSync('git', ['ls-files', 'tests/repo/*.test.ts'], { cwd: root, encoding: 'utf8', timeout: 30_000 })
      .split('\n')
      .filter((f) => f && f !== 'tests/repo/spawn-timeout-guard.test.ts');
    expect(files.length).toBeGreaterThan(100);
    const found: Record<string, number> = {};
    const high: string[] = [];
    for (const f of files) {
      const text = readFileSync(resolve(root, f), 'utf8');
      const n = unboundedSpawns(text).length;
      if (n > 0) found[f.replace('tests/repo/', '')] = n;
      for (const ms of timeoutsAtOrAbove(text, TEST_TIMEOUT_MS)) high.push(`${f}: timeout ${ms}`);
    }
    expect(found).toEqual(ASYNC_OFFENDERS);
    expect(high).toEqual([]);
  });
});

import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { TEST_TIMEOUT_MS } from '../../vitest.config';

const root = resolve(import.meta.dirname, '../..');

// A tests/repo test that spawns a child process without a `timeout` option blocks its vitest worker for as long as the child
// hangs (hook-hardening took 845 s on the PC gate and only then reported the 240 s test timeout). Every spawn call must pass
// `timeout: <ms>` below TEST_TIMEOUT_MS, so a hung child fails fast and names itself. A call whose options are built elsewhere
// can carry a `spawn-timeout-ok: <why>` comment inside the call. Async spawn/execFile calls are covered too (long-lived servers killed in afterEach carry `spawn-timeout-ok`). Sync offenders: none; async offenders are in ASYNC_OFFENDERS (file -> unbounded calls, measured 2026-12-14): do not add to it, add a timeout.
const SPAWN = /\b(spawnSync|execFileSync|execSync|spawn|execFile)\(/g;

const ASYNC_OFFENDERS: Record<string, number> = {
  'browser-slot.test.ts': 1,
  'coord-state-lease.test.ts': 1,
  'cpu-slot-settles.test.ts': 1,
  'disk-guard-tick-tiers.test.ts': 2,
  'e2e-preview-server.test.ts': 3,
  'e2e-server.test.ts': 1,
  'merge-queue-busy.test.ts': 1,
  'pc-gate-fallbacks-real-rerun.test.ts': 1, // a comment mentioning spawn()
  'pool-claim-lock.test.ts': 1,
  'run-ledger.test.ts': 1,
};

/** Returns the source text of each spawn call that has no `timeout` in its argument list. */
export function unboundedSpawns(text: string): string[] {
  const bad: string[] = [];
  for (const m of text.matchAll(SPAWN)) {
    let depth = 1;
    let i = m.index + m[0].length;
    const start = i;
    while (i < text.length && depth > 0) {
      const c = text[i];
      if (c === '(') depth++;
      else if (c === ')') depth--;
      i++;
    }
    const args = text.slice(start, i - 1);
    if (!/\btimeout\b/.test(args) && !/spawn-timeout-ok/.test(args)) bad.push(`${m[1] ?? 'spawn'}(${args.slice(0, 60).replace(/\s+/g, ' ')}`);
  }
  return bad;
}

/** Timeouts given as numeric literals must stay below the global test timeout. */
export function timeoutsAtOrAbove(text: string, limitMs: number): string[] {
  return [...text.matchAll(/\btimeout: ?([0-9_]+)\b/g)]
    .map((m) => Number((m[1] ?? '').replaceAll('_', '')))
    .filter((ms) => ms >= limitMs)
    .map(String);
}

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

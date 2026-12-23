import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { main, readStatus, type Deps, type RunResult } from '../../tools/ci/nightly-e2e';
import { REST_SHARDS, nextShard, readRestShard, shardArgs, writeRestShard } from '../../tools/ci/nightly-rest-shard';
import { fakeSha } from './helpers/fake-sha';

// idea weekly-rest-shard-k-of-n-1223: the weekly rest run is one Playwright shard k/n, k rotating, so each spec runs once per n weeks.
describe('nextShard (pure)', () => {
  it('starts at 1 with no record, a record from another n, or an out-of-range one', () => {
    expect(nextShard(undefined)).toBe(1);
    expect(nextShard({ shard: 2, of: 5 })).toBe(1);
    expect(nextShard({ shard: 0, of: REST_SHARDS })).toBe(1);
    expect(nextShard({ shard: REST_SHARDS + 1, of: REST_SHARDS })).toBe(1);
  });
  it('rotates 1..n and wraps, so n runs cover every shard', () => {
    const seen: number[] = [];
    let last: { shard: number; of: number } | undefined;
    for (let i = 0; i < REST_SHARDS * 2; i++) {
      const k = nextShard(last);
      seen.push(k);
      last = { shard: k, of: REST_SHARDS };
    }
    expect(seen).toEqual([1, 2, 3, 1, 2, 3]);
    expect(nextShard({ shard: 2, of: 4 }, 4)).toBe(3);
  });
});

describe('shardArgs', () => {
  it('adds --shard=k/n for the rest tier only', () => {
    expect(shardArgs('rest', 2, 3)).toEqual(['--shard=2/3']);
    expect(shardArgs('important', 2, 3)).toEqual([]);
    expect(shardArgs('full', 2, 3)).toEqual([]);
  });
});

const SHA = fakeSha('d');
let dir: string;
let calls: string[][];
beforeEach(() => {
  mkdirSync(resolve('.scratch'), { recursive: true });
  dir = mkdtempSync(join(resolve('.scratch'), 'rest-shard-'));
  mkdirSync(join(dir, 'repo', '.scratch', 'nightly-wt'), { recursive: true });
  calls = [];
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});
const deps = (routerCode = 0): Deps => ({
  env: {},
  repo: join(dir, 'repo'),
  statusDir: join(dir, 'gate'),
  now: () => new Date('2026-12-06T10:00:00Z'),
  run: (cmd, args): RunResult => {
    if (cmd === 'git' && args[0] === 'rev-parse') return { code: 0, stdout: `${SHA}\n`, stderr: '' };
    if (cmd === 'corepack') {
      if (args.includes('--pc-detach')) calls.push([...args]);
      return { code: routerCode, stdout: 'detached: pnpm e2e:remote -- --pc-attach raw-9\n', stderr: 'queued raw-9\n' };
    }
    return { code: 0, stdout: '', stderr: '' };
  },
  out: () => undefined,
  err: () => undefined,
});
const restDir = (): string => join(dir, 'gate', 'rest');

describe('weekly rest submit', () => {
  it('runs shards 1, 2, 3, 1 on successive submits and records the last one in the rest status dir', () => {
    const got: (string | undefined)[] = [];
    for (let i = 0; i < REST_SHARDS + 1; i++) {
      main(['submit', '--tier', 'rest', '--allow-stale'], deps());
      got.push(calls[i]?.find((a) => a.startsWith('--shard=')));
      expect(readRestShard(restDir())).toEqual({ shard: (i % REST_SHARDS) + 1, of: REST_SHARDS });
    }
    expect(got).toEqual(['--shard=1/3', '--shard=2/3', '--shard=3/3', '--shard=1/3']);
    expect(readStatus(restDir())?.reason).toContain(`shard 1/${String(REST_SHARDS)}`);
  });
  it('a failed submit does not advance the shard', () => {
    mkdirSync(restDir(), { recursive: true });
    writeRestShard(restDir(), { shard: 1, of: REST_SHARDS });
    main(['submit', '--tier', 'rest', '--allow-stale'], deps(1));
    expect(readRestShard(restDir())).toEqual({ shard: 1, of: REST_SHARDS });
  });
  it('the important tier gets no --shard and writes no shard state', () => {
    main(['submit', '--tier', 'important', '--allow-stale'], deps());
    expect(calls[0]?.some((a) => a.startsWith('--shard'))).toBe(false);
    expect(readRestShard(join(dir, 'gate'))).toBeUndefined();
  });
});

// idea weekly-rest-lost-shard-repeat-1223
describe('weekly rest lost job', () => {
  it('a resubmit after a lost PC job repeats the lost shard; the next collected run advances', () => {
    main(['submit', '--tier', 'rest', '--allow-stale'], deps());
    main(['submit', '--tier', 'rest', '--allow-stale'], deps());
    expect(readRestShard(restDir())?.shard).toBe(2);
    const st = readStatus(restDir());
    writeFileSync(join(restDir(), 'nightly-status.json'), JSON.stringify({ ...st, state: 'not-run', exit: 93, reason: 'PC job lost' }));
    calls = [];
    main(['submit', '--tier', 'rest', '--allow-stale'], deps());
    expect(calls[0]?.find((a) => a.startsWith('--shard='))).toBe('--shard=2/3');
    expect(readRestShard(restDir())?.shard).toBe(2);
    main(['submit', '--tier', 'rest', '--allow-stale'], deps());
    expect(calls[1]?.find((a) => a.startsWith('--shard='))).toBe('--shard=3/3');
  });
});

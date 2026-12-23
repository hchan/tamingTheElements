/**
 * Weekly rest tier, k-of-n shards (idea weekly-rest-shard-k-of-n-1223). The 2026-12-20 rest run did 480+ tests in 7 h with the *_FULL flags
 * on (tools/ci/e2e-durations.json, flags off: 154 files, 8897 s) and the 6.5 h soft deadline (soft-deadline.ts) only makes the same tail
 * partial every week. Each weekly submit now runs ONE Playwright shard `--shard=k/n`; k rotates 1..n, so every rest spec runs at least once
 * per n weeks. State is one small file in the rest status dir (`<tte-gate>/rest/`, the nightly-precheck-retry.ts precedent), advanced only
 * after the router accepted the job. Only the rest tier is sharded.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { readStatus } from './nightly-e2e-helpers';
import { isJobLost } from './nightly-resubmit';

/**
 * n = 3: the unsharded run needs about 7 h (the cap) with the FULL flags, so n = 2 leaves about 3.5 h per run (50 % of the soft deadline)
 * and n = 3 about 2.3 h (36 %), room for the tier to grow; n = 4 would stretch the revisit to a month.
 */
export const REST_SHARDS = 3;

export const REST_SHARD_FILE = 'rest-shard.json';

export interface RestShardState {
  /** The shard (1-based) the newest accepted rest submit ran. */
  readonly shard: number;
  /** The shard count that submit used. */
  readonly of: number;
}

/** Pure: the shard the next rest run takes. No record, a record from another n, or an out-of-range one starts at 1. */
export function nextShard(last: RestShardState | undefined, n: number = REST_SHARDS): number {
  if (!last || last.of !== n || !Number.isInteger(last.shard) || last.shard < 1 || last.shard > n) return 1;
  return (last.shard % n) + 1;
}

/** Router args of a tier's run: `--shard=k/n` for the rest tier only. */
export function shardArgs(tier: string, shard: number, n: number = REST_SHARDS): string[] {
  return tier === 'rest' ? [`--shard=${String(shard)}/${String(n)}`] : [];
}

/** The recorded state; undefined when the file is missing or unusable (a fresh rotation, shard 1, is the safe reading). */
export function readRestShard(dir: string): RestShardState | undefined {
  try {
    const o = JSON.parse(readFileSync(join(dir, REST_SHARD_FILE), 'utf8')) as Partial<RestShardState>;
    return typeof o.shard === 'number' && typeof o.of === 'number' ? { shard: o.shard, of: o.of } : undefined;
  } catch {
    return undefined;
  }
}

export function writeRestShard(dir: string, s: RestShardState): void {
  writeFileSync(join(dir, REST_SHARD_FILE), `${JSON.stringify(s)}\n`);
}

/** One rest submit's shard: router args, the pending-status note, and `commit()` to run once the router accepted the job (a failed submit leaves the rotation where it was). Other tiers: no args, no note, a no-op commit. */
export function restShard(dir: string, tier: string): { readonly args: string[]; readonly note: string | undefined; readonly commit: () => void } {
  if (tier !== 'rest') return { args: [], note: undefined, commit: () => undefined };
  const last = readRestShard(dir);
  // A lost PC job (exit 93) never reported: its resubmit repeats that shard, so the rotation advances only past a shard whose run was collected.
  const lost = last !== undefined && last.of === REST_SHARDS && last.shard >= 1 && last.shard <= REST_SHARDS && isJobLost(readStatus(dir));
  const shard = lost && last ? last.shard : nextShard(last);
  return {
    args: shardArgs(tier, shard),
    note: `submitted, not collected yet (shard ${String(shard)}/${String(REST_SHARDS)})`,
    commit: () => {
      try { writeRestShard(dir, { shard, of: REST_SHARDS }); } catch { /* advisory: the next run then restarts at shard 1 */ }
    },
  };
}

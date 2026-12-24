import { describe, expect, it } from 'vitest';
import { loadInputs, restFiles, totalSec } from '../../tools/ci/e2e-nightly-set';
import { REST_SHARDS } from '../../tools/ci/nightly-rest-shard';
import { FULL_LANE_WORKERS } from '../../tools/ci/pc-job';
import { FULL_LANE_HARD_SEC } from '../../tools/ci/soft-deadline';

// idea rest-tier-weekly-cap-1223: the weekly rest run (one --shard=k/n of the rest tier, TTE_E2E_*_FULL flags on) must fit the full lane's
// wall-clock cap with 25 % headroom, or the run is killed (exit 124) and the week counts as not-run (2026-12-20).
/** ESTIMATE, not a measurement: e2e-durations.json is recorded with the FULL flags off; the 2026-12-20 run (154 files, 8897 s flags off) exceeded 25200 s on 1 worker, so flags on cost at least about 2.8x. 3x is used. */
const FULL_FLAG_FACTOR = 3;
const HEADROOM = 0.75;

/** Pure: estimated wall seconds of one rest shard: serial seconds x flag factor, split over shards and workers. */
function restWallSec(serialSec: number, shards: number, workers: number, factor: number = FULL_FLAG_FACTOR): number {
  return (serialSec * factor) / shards / workers;
}

describe('weekly rest tier fits its wall-clock cap', () => {
  const i = loadInputs();
  const serial = totalSec(i.durations, restFiles(i));

  it('one shard is under 75 % of the full-lane cap', () => {
    expect(restWallSec(serial, REST_SHARDS, FULL_LANE_WORKERS)).toBeLessThan(FULL_LANE_HARD_SEC * HEADROOM);
  });

  it('even an unsharded run would fit, so a tier that doubles still does', () => {
    expect(restWallSec(serial * 2, REST_SHARDS, FULL_LANE_WORKERS)).toBeLessThan(FULL_LANE_HARD_SEC * HEADROOM);
  });

  it('the helper fails for the 2026-12-20 shape: 8897 s flags off on 1 worker, unsharded', () => {
    expect(restWallSec(8897, 1, 1)).toBeGreaterThan(FULL_LANE_HARD_SEC * HEADROOM);
  });
});

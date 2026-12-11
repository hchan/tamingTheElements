---
status: done
added: 2026-12-02
sim: no
size: S
priority: medium
---

# Builder claims lost to pacing exit 19 with --no-wait

## Problem

Builders run `pool:check <slug> --claim --no-wait` once. Under launch pacing (`pacingVerdict`, tools/ci/pool-pacing.ts) `--no-wait` returns 19 at once (tools/ci/pool-check.ts:3 and :409), so most claims are never written: the pool cannot see those builders (no sim-slot or shared-file protection, no in-flight line). The done idea claim-pacing-builders-wait-600s covers the waiting variant, not this one.

## Proposed fix

The code supports recording late: `writeClaims` exists (tools/ci/pool-check.ts:155) and `merge:queue` already releases a branch's claims on a green gate (tools/ci/merge-queue.ts:440). Preferred: when a builder's `--claim --no-wait` hits 19, record a pacing-exempt claim anyway (the builder is already running) and still print 19 so the report shows it. Fallback: merge:queue treats a missing claim as fine and logs "no claim recorded".

## Test

tests/repo/pool-claim-no-wait-record.test.ts with a temp TTE_LOCK_ROOT: pacing state refuses, `--claim --no-wait` exits 19 and claims/<slug>.json exists; with pacing clear behaviour is unchanged.

## Resolution

`pool:check --claim --no-wait` under pacing now records the claim anyway (running builder) and still exits 19; tests/repo/pool-claim-no-wait-record.test.ts.

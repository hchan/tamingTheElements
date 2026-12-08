---
status: done
added: 2026-12-02
sim: no
size: S
priority: medium
---

# Batch claim command so simultaneous launches record every claim

## Problem

When 5-11 builders launch at once, `pool:check --claim --no-wait` returns 19 (pacing) or 20 (claim lock busy, 20000 ms) for most of them and their claims go unrecorded, so the shared-file and sim-slot protection is missing. Related and in flight: pool-claim-lost-on-pacing (branch aca0e2f); see also pool-check-claim-retry-on-pacing and claim-pacing-builders-wait-600s. This idea covers the batch case only.

## Proposed fix

Let the coordinator claim before launch: add `pool:check --claim-batch slug1,slug2,...` that takes the lock once, applies pacing per batch rather than per claim, and records every claim or reports exactly which slugs were refused and why. Builders then skip their own claim.

## Test

Repo test: a batch of N slugs records N claims in one call (N=0 is a no-op); a held shared file refuses only its own slug with exit 11 while the others are recorded.

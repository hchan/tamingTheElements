---
slug: stale-claim-corrupt-record
status: done
sim: no
added: 2026-12-02
---
# Corrupt pool claim record counts as held

## Problem
In tools/ci/pool-check.ts `readClaims` ignored an unparsable claim file (so a live claim was treated as free and could be taken twice) and a garbage `since` produced NaN ages that never compared as stale. A silent check is red.

## Proposed fix
A corrupt claim (bad JSON, missing key/slug, non-finite since) counts as HELD (key from the file name, since from mtime) and prints one stderr line naming the file. `staleClaimReason` reports a non-finite `since` as corrupt.

## Test
tests/repo/pool-check-stale-claim.test.ts: garbage timestamp stays held and warns; good claim unchanged.

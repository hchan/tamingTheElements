---
status: done
added: 2026-12-02
---
# Unit tests for staleClaimReason and staleLocation

## Problem

`staleClaimReason` (tools/ci/pool-check-next.ts) and `staleLocation` (tools/ci/pool-check.ts) decide whether a claim is released or an idea file is hidden, but had no direct unit tests (`staleClaimReason` was only reached through `splitStaleClaims` in pool-stale-inflight-claims.test.ts; `staleLocation` only through `doneReason`). A corrupt claim record is handled badly today: `readClaims` swallows unparsable files (`catch { /* ignore */ }`, so the claim is silently free), and a record with a missing or non-numeric `since` gives a `NaN` age, so `staleClaimReason` returns undefined (silently held) while `readClaims` deletes it (`NaN <= max` is false).

## Proposed fix

Add tests/repo/pool-check-stale-claim.test.ts covering live, missing worktree, merged (with grace), main-checkout age and `staleLocation` cases. The corrupt-record behaviour is pinned with `it.fails` tagged `KNOWN-BUG:stale-claim-corrupt-record`. A later fix: `staleClaimReason` returns `corrupt claim record` for a non-finite `since` or an empty worktree, and `readClaims` reports unreadable files instead of ignoring them.

## Test

The new test file, mutation checked by breaking each function.

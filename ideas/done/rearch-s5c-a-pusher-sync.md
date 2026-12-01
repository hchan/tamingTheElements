---
status: done
added: 2026-11-30
---

# pushToMainSync for sync callers

## Problem

The nightly chains (pushCleanNight, pushMerged, fix()) are synchronous; `pushToMain` is async. Also pusher.ts imported `pushArgsFor` from nightly-push.ts (cycle once nightly-push imports the pusher).

## Findings

`pushToMain` is split into shared helpers (`tryAcquire`, `lockedPush`, `invalidSha`, `heldOut`) and `pushToMainSync` uses them with a blocking `Atomics.wait` (`blockingSleep`, overridable with `sleepSync` in tests). Same lease, heartbeat, ttlHard 10 min, 12 min wait capped by hardStopMs. `pushArgsFor` moved to tools/ci/push-args.ts and is re-exported from nightly-push.ts. Parity test runs six fakes through both and compares outcomes.

## Progress

- DONE slice 2a: pusher sync + push-args move.

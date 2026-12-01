---
status: idea
added: 2026-11-30
---

# Minors from the pusher re-architecture integration review (slices 5c and 5d)

## Problem

The Opus integration review of the clean-night and fix-loop pushers (both now land through `pushToMainSync`) found these Minors. None fixed yet.

## Findings

- `already-on-origin` is recorded as `pushed:true` by `pushCleanNight` (nightly-push.ts, near the push) but as `pushed:false` / `alreadyOnOrigin` by `pushMerged`; one convention is needed.
- Frozen clocks in `nightly-push-dry` and `nightly-sim` make the pusher wait on a live lease holder (the injected `now` never advances, so the wait never ends until the real sleep budget).
- No hard-stop check before taking the lease or after `gate:commit`: a push can start at or after 07:00.
- No timeout on the 02:00 pusher fetch and push (`realDeps` allows 2 h).
- Three different fallback lease dirs when `rev-parse --git-common-dir` fails (nightly-push: statusDir; nightly-fix-land: `<repo>/.git`; push-main: relative `tte-locks`), so the pushers would not exclude each other.
- `pushMerged` `hardStopMs` lacks the `MAX_RUN_MS` min that `pushThroughPusher` applies.
- tests/repo/nightly-fix-land.test.ts:359 passes `pid`/`pidAlive` through an `as LandDeps` cast that `pushMerged` drops; it passes only because pid 1 is alive.
- `git push` error text is copied unredacted into status and logs (use `redact()`).
- Dry-run `reasonLines` prints WOULD NOT PUSH with no reason for `already-on-origin`.
- nightly-fix-land.ts:7 lock-order wording reads as nesting though the merge lock is released first.

## Test

One test per item that fails without its fix.

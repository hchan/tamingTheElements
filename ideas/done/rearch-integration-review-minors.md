---
status: done
added: 2026-11-30
---

# Minors from the pusher re-architecture integration review (slices 5c and 5d)

## Problem

The Opus integration review of the clean-night and fix-loop pushers (both now land through `pushToMainSync`) found these Minors. None fixed yet.

## Findings

Fixed in the first slice (tests/repo/rearch-review-minors.test.ts): lease dir fallback for push-main and nightly-fix-land (`pushLeaseDirFor`; nightly-push keeps the status dir only so the dry run stays isolated), `MAX_RUN_MS` cap in `pushMerged`, pid/pidAlive forwarding and the cast in the land test, redacted push errors, dry-run reason for no blockers, lock-order wording, a hard-stop check after `gate:commit`, 2 min timeout per fetch/push child of the 02:00 pusher.

Still open:

- `already-on-origin` is recorded as `pushed:true` by `pushCleanNight` (nightly-push.ts) but as `pushed:false` / `alreadyOnOrigin` by `pushMerged`; one convention is needed.
- Frozen clocks in `nightly-push-dry` and `nightly-sim` make the pusher wait on a live lease holder (the injected `now` never advances).
- No hard-stop check before taking the lease in `pushThroughPusher` itself (the pre-gate and post-gate checks cover the 02:00 path only).

## Test

One test per item that fails without its fix.

---
status: idea
added: 2026-11-30
---

# pushToMainSync for sync callers

Slice of [rearch-evidence-and-single-pusher](rearch-evidence-and-single-pusher.md) (slice 5c-a).

## Problem

- `pushToMain` in `tools/ci/pusher.ts` is async (it waits for the `push-main` lease with `d.sleep`), but the 02:00 chain and the fix-loop landing code are synchronous.
- A sync caller cannot await it, so such callers either pushed with their own `git push` or dropped the lease.
- Two pushers then race on origin/main without the shared `push-main` lease, which is the rearch's single-pusher rule.
- Current state to verify first: `pushToMainSync` already exists in `tools/ci/pusher.ts` (same lease, checks and outcomes, waits with `sleepSync`); confirm every sync caller uses it and close this slice if so.

## Proposed fix

- Keep `pushToMainSync(d, sha, why)` as the only sync entry; it shares `tryAcquire`, `lockedPush` and `invalidSha` with the async one so the two cannot drift.
- Wait with `d.sleepSync` (default `blockingSleep`, `Atomics.wait`, no spinning); use `steppedClock` in rehearsals so a live holder is given up on at `PUSH_LEASE_WAIT_MS`.
- Grep `tools/ci` for a raw `git push` or `pushMerged` left on a sync path and route it through `pushToMainSync`.
- Do not change lease constants or outcome kinds.

## Test

- `tests/repo/pusher.test.ts`: a sync push returns the same `PushOutcome` as the async one for pushed, already-on-origin, blocked and lease-held cases.
- A held lease with a `steppedClock` gives `lease-held` after the wait cap, without real sleeping.
- It fails if the sync path skips the lease.

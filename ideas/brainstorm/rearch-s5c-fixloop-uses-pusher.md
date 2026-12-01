---
status: idea
added: 2026-11-30
---

# Fix loop lands through pushToMain

Slice of [rearch-evidence-and-single-pusher](rearch-evidence-and-single-pusher.md) (slice 5c).

## Problem

- The 05:00 fix loop (`tools/ci/nightly-fix.ts`, `nightly-fix-land.ts`, `nightly-fix-attempt.ts`) is the second pusher besides the 02:00 job.
- If it lands with its own `git push` it skips the `push-main` lease, the fetch/fast-forward checks and the shadow evidence line in `pusher.ts`.
- The 02:00 job and the fix loop can then push at the same time, or one can overwrite the other's decision.
- Current state to verify first: `nightly-fix-land.ts` already references `pushToMain`; check that no other path in the fix loop pushes directly.

## Proposed fix

- Make every fix-loop landing call `pushToMain` (or `pushToMainSync` where the caller is synchronous) with `hardStopMs` set to the 07:00 hard stop.
- Map outcomes: `pushed` and `already-on-origin` count as landed; `lease-held`, `blocked` and `push-failed` are reported as blockers in `nightly-fix-status.json`, never retried in a loop.
- Pass `evidencePath` so the shadow line is printed.
- Plain fast-forward only, never forced.

## Test

- `tests/repo/nightly-fix-land.test.ts`: with a fake `run`, the landing issues its push only via the pusher (lease taken, released after).
- A held lease yields a `lease-held` blocker and no `git push` call.
- A grep-style repo test that `nightly-fix*.ts` contains no direct `'push'` git invocation.

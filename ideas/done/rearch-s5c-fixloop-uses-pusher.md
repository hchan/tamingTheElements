---
status: done
added: 2026-11-30
---

# Fix loop lands through pushToMain

## Problem

The fix loop pushed with its own `pushMerged` outside the `push-main` lease, so it could race the 02:00 pusher.

## Findings (2026-11-30)

- Every caller is sync (attemptAndVerify -> fixInner -> fix()); `pushToMainSync` (tools/ci/pusher.ts) fits.
- `pushMerged` keeps the `landBlockers` checks that need no network (hex, env, deadline, greens, M in local main); the origin-side checks now happen inside the pusher after its fetch.
- Outcomes: pushed -> Pages dispatch; already-on-origin -> success; lease-held/blocked/push-failed -> `blockers: [reason]` (a failed push re-fetches once and reports already-on-origin if M arrived).
- Lease dir: `git rev-parse --git-common-dir` or `<repo>/.git`; `LandDeps.sleepSync` is the wait seam. Lock order fix lock -> merge lock (integrateMain, released) -> push lease.

## Proposed fix

Done in tools/ci/nightly-fix-land.ts.

## Test

tests/repo/nightly-fix-land.test.ts: held lease gives pushed:false with zero `git push` calls (fails without the change).

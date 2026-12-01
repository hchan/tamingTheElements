---
status: idea
added: 2026-11-30
---

# Clean-night 02:00 push lands through pushToMain

Slice of [rearch-evidence-and-single-pusher](rearch-evidence-and-single-pusher.md) (slice 5d).

## Problem

- The 02:00 job (`tools/ci/nightly-push.ts`) pushes after a green or known-red-only full run.
- The rearch wants one pusher for the 02:00 job and the 05:00 fix loop, so both take the same `push-main` lease and run the same checks.
- A clean-night path that pushes by its own git call would bypass the lease and the evidence line.
- Current state to verify first: `tests/repo/nightly-push-pusher.test.ts` exists; confirm the clean-night branch (nothing to fix, just push) goes through `pushToMainSync`, not only the fixed-night branch.

## Proposed fix

- Route the clean-night push through `pushToMainSync(d, sha, 'nightly clean')` with `hardStopMs` at the 07:00 stop and `evidencePath` set.
- Print the `PushOutcome` kind and reason into the nightly status file so `pnpm nightly:diagnose` can tell `lease-held` from `blocked`.
- After a successful push keep the existing Pages `workflow_dispatch`; do not dispatch on `blocked` or `lease-held`.
- No change to when the job decides to push, only how it lands.

## Test

- `tests/repo/nightly-push-pusher.test.ts`: a clean night calls the pusher once and writes `pushed:true` on `pushed`.
- `lease-held` writes `pushed:false` with the reason and does not dispatch Pages.
- Fails if the clean branch calls `git push` directly.

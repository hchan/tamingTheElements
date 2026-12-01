---
status: done
added: 2026-11-30
---

# Clean-night 02:00 push lands through pushToMain

## Problem

`pushCleanNight` (and so `pushLastGreen`, which only calls it) ran its own `git push origin <sha>:main` with no lease and no
fetch/fast-forward re-check, so it could race the other pushers (05:00 fix loop, manual `push:main`).

## Findings

- `pushLastGreen` never pushes itself: all three of its paths end in `pushCleanNight(..., secondChance = true)`. One wiring point.
- The whole 02:00 chain is sync, so the push uses `pushToMainSync` (lease `push-main` in `<git common dir>/tte-locks`, falling back to the status dir when git cannot say).
- Hard stop for the lease wait: `min(startMs + MAX_RUN_MS, deadlineFor(startMs))`.
- Outcomes: pushed = success + Pages dispatch; already-on-origin = success, no dispatch; lease-held, blocked, push-failed = `pushed:false` with the kind and reason as the blocker (`git push failed (not forced)` keeps its old wording).
- Existing fakes returned 0 for every `merge-base`, so the pusher saw the sha as already on origin; fakes now answer 1 for "tested sha is an ancestor of origin/main" (more realistic; no assertion weakened).

## Test

tests/repo/nightly-push-pusher.test.ts: pushed, already-on-origin (no push, no gh), lease-held (live lease past the hard stop), rejected push. The already-on-origin and lease-held cases fail on the old code.

---
status: done
added: 2026-12-19
sim: no
priority: high
---

# victory-still nykra KO red (nightly 2026-12-18)

The nightly full e2e (PC job raw-20261218-233626-full-1d737f, sha 1d406e6) failed
`tests/e2e/victory-still.spec.ts:40:106 > nykra loses the match: its KO still replaces the portrait on the results screen`
after 1.0m (timeout); 370 of 390 passed so far. Not in tools/ci/known-red.json.

Plan: read the job log, rerun the spec 3x through the router, classify flake vs real, harden or fix.

## Outcome

Not reproducible: 3 of 3 passed on the unfixed base (PC job raw-20261219-025815-short-2d0e60). The 1.0m failure matches the shared 55 s
`waitForArena` limit (tests/e2e/support/wait.ts) timing out under full-lane load; the spec's own budget is 120 s. Fix: victory-still.spec.ts
passes `{ timeout: 90_000 }` to its five `waitForArena` calls (long gate, no tag: two-round fight, about 20 s).

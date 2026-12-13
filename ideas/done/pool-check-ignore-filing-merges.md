---
status: done
added: 2026-11-29
---
# pool:check must not read an idea-filing merge as "done"

Files: tools/ci/pool-check-next.ts, tests/repo/pool-check-next.test.ts
Sim: no
Size: S

## Problem
`finishedReason` treats any `Merge ... (<slug>)` subject on main as the builder having finished. Idea-filing merges (`Merge File <slug> idea (<slug>)`) reuse the slug, so a freshly filed idea (e.g. split-nightly-fix-loop-ts, 2026-11-29) is reported code 10 "merged" and can never be claimed.

## Goal
Ignore subjects that start `Merge File ` (and `Merge Add idea `, `Merge Close `) when deciding done. Real builder merges still count.

## Acceptance
Test in the existing pool-check-next test file: a `Merge File x idea (x)` subject does not finish x; `Merge Do x (x)` still does. Fails without the change.

## Progress
2026-11-29: DONE. `finishedReason` skips `Merge File `, `Merge Add idea `, `Merge Close ` subjects (FILING_MERGE); test in tests/repo/pool-next.test.ts.

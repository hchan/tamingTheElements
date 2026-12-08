---
status: done
added: 2026-12-01
source: scout-c4-refill2
---

# coord-state-unknown-not-idle

files: tools/ci/coord-state.ts, tests/repo/coord-state.test.ts
goal: `pcOverdueText` swallows a git-log failure ("main time unknown: gate rule skipped") and prints `(on time)`. `mergeRunnerText` reads an unreadable merge lock as `merging: (none)`. Print `(main time unknown: gate overdue rule skipped)` and `merging: (lock unreadable)` instead.
test: `pcOverdueText` with a common dir that has no main ref does not return "(on time)". `mergeRunnerText` with a corrupt lock file returns "lock unreadable". Both fail today.
acceptance: neither failure prints an all-clear. Normal output is unchanged.
sim: no
size: S

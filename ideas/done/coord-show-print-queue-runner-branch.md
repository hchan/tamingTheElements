---
status: done
added: 2026-11-30
---

# coord-show-print-queue-runner-branch

pnpm coord:show should print the merge-queue runner's current branch (from the merge lock or queue state) so nobody needs pgrep to see what is merging.

Size: S. Non-sim. Filed from followups-1130g.

Done: `coord:show` prints a `== merge runner ==` block (merge lock holder branch and age, live pid only, plus unmerged queue.md rows); `mergeRunnerText` in tools/ci/coord-state.ts, tests in tests/repo/coord-state.test.ts.

---
status: done
added: 2026-11-29
---

# pool:check: a "Merge follow-up filing" commit must not count as shipped

sim: no | size: S

`pool:check <slug> --claim` exits 10 ("merged") for an idea whose only merge is its own filing commit, e.g. `Merge Merge follow-up filing 7 (red-weather-d5-help-banned-words)`, so the coordinator needs `--force` to launch the builder. Treat a merge whose subject starts with `Merge Merge follow-up filing` or `File ` as not shipping the slug.

Files: tools/ci/pool-check.ts (shipped-merge matcher), tests/repo/pool-check.test.ts
Tests: a case where the only commit naming the slug is a filing merge returns launchable; a real `Merge <what> (<slug>)` still returns 10.
Acceptance: no `--force` needed after filing an idea.

## Progress

- 2026-11-29: DONE. isFilingSubject in tools/ci/pool-check.ts excludes filing merges from doneReason and shippedReason; test in tests/repo/pool-check.test.ts.

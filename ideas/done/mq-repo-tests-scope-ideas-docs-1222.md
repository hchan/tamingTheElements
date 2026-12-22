---
status: done
added: 2026-12-22
priority: high
class: process
---

# Scope the merge-queue repo-tests step for ideas/docs/.claude changes

The post-merge `repo-tests` step of `merge:queue` took 811-827 s per merge (merge-queue runner log, 2026-12-22, measurement) against 5 s for the cheap check, because `repoTestSelection` returned the whole `tests/repo` project whenever any changed path was under ideas/, docs/ or .claude/, and nearly every branch moves an idea file. Select the tests that read those trees instead (data-driven from test source, plus a small explicit list covering the 2026-12-17 and 2026-12-22 reds), keep the full project for config, selector, lockfile and tests/setup changes and for a throwing selection, and prove it with a repo test.

## Outcome

`repoTestSelection` (tools/ci/merge-queue-repo-guard.ts) no longer falls back to the whole project for ideas/, docs/ and .claude/; `treeReaderTests` (tools/ci/merge-queue-repo-tests.ts) adds the tests whose source references the changed tree and reads files, plus name-matched guards and an explicit list (the six 2026-12-22 reds, wait-until, repo-map, links). Test: tests/repo/merge-queue-repo-tests-scope-1222.test.ts.

Measurement (this worktree, 2026-12-22): an ideas-only plus tools/ci change selects 353 of 1554 repo test files (23 percent); that selection ran in 66 s against 322 s for the whole `--project repo` (1567 files). Under merge-queue load the whole project took 811-827 s.

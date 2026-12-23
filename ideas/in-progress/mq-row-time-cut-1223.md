---
status: in-progress
added: 2026-12-23
priority: high
class: process
---

# Cut the merge-queue per-row time for e2e-spec rows

36 rows wait on a serial merge queue. Per-row phase times (measured, mq-runner.log, `.scratch/mq-times.md`): merge 0.1 s, cheap check about 5 s, repo-tests 36-82 s normally but 920-951 s when the diff touches a `tests/e2e/*.spec.ts`, because `repoTestSelection` falls back to the whole `tests/repo` project for every non-repo path under `tests/`. The ai-variety-summary process seen live is one test of that whole-project run. Select the e2e-spec readers instead of the whole project for spec-only edits; keep the whole project for helpers, setup, config and unusable selections.

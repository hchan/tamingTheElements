---
status: done
added: 2026-12-23
priority: high
class: process
---

# Cut the merge-queue per-row time for e2e-spec rows

36 rows wait on a serial merge queue. Per-row phase times (measured, mq-runner.log, `.scratch/mq-times.md`): merge 0.1 s, cheap check about 5 s, repo-tests 36-82 s normally but 920-951 s when the diff touches a `tests/e2e/*.spec.ts`, because `repoTestSelection` falls back to the whole `tests/repo` project for every non-repo path under `tests/`. The ai-variety-summary process seen live is one test of that whole-project run. Select the e2e-spec readers instead of the whole project for spec-only edits; keep the whole project for helpers, setup, config and unusable selections.

## Outcome

`repoTestSelection` (tools/ci/merge-queue-repo-guard.ts) no longer returns the whole `tests/repo` project when the diff only edits `*.spec.ts` under tests/e2e, e2e-pages, visual or browser; `specReaderTests` (tools/ci/merge-queue-repo-tests.ts) selects the tests that read files and reference the spec trees, plus an explicit list of helper-reading spec guards. Helpers, tests/setup, config and a throwing selection still run the whole project. Test: tests/repo/merge-queue-spec-only-scope-1223.test.ts (fails on main's guard, passes with the change).

Measured before (mq-runner.log, 87 rows with a repo-tests step): 51 rows averaged 831 s of repo-tests, 36 rows averaged 57 s; the last two e2e-spec rows took 920.6 s and 951.5 s against 62 s for a comparable non-spec row. Merge 0.1 s and cheap check 1-9 s are not the cost. The per-row `git worktree add --detach` of the 16.3k-file tree takes 3.1 s (measured here), and runs only on the red path, so a persistent merge worktree would save about 3-6 s on red rows only; not worth it. The `ai-variety-summary.ts` process is a spawn in tests/repo/ai-variety-summary.test.ts, part of the whole-project run, not a separate step.

Expected saving (estimate): about 850-890 s per e2e-spec row (950 s to about 60-100 s); the e2e trim work makes spec-only rows a large share of the queue (2 of the last 9 measured rows), so about 200 s per row averaged over the queue.

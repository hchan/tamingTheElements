---
status: done
added: 2026-11-29
sim: no
---

# Warn about stale builder forks before gates run

Builders repeatedly reported `src/game/views/pose-layer.ts` at 503 lines (over the size limit) when main has it at 444: the fork was cut from a stale base, so the report was a false alarm.

Do next: add a check to builder briefs and `base:check` that reports a fork more than 20 commits behind main before any gate runs, naming the gap and suggesting a rebase. Acceptance: `base:check` prints a stale-fork warning for a worktree 21+ commits behind main and stays quiet otherwise, with a test.

Done 2026-11-29: tools/ci/base-check.ts staleForkWarning (first-parent count, threshold 20) printed by base:check; test in tests/repo/base-check.test.ts.

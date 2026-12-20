---
status: done
added: 2026-12-17
priority: medium
---
# coord:show: newest PC gate result per finished builder branch

Merge candidates are found by opening each worktree's `.scratch/*.log`, and a stale log (old run, stale base) is easily read as a current red (2026-12-17: gem shards).

Goal: `coord:show` (new small module next to tools/ci/coord-pc-jobs.ts) lists, per `.claude/worktrees/agent-*` branch with commits ahead of main, the newest gate job id, its sha vs the branch tip (current or stale) and the result (pending, green, red, rc=124).
Files: new tools/ci module + hook in coord-state.ts, tests/repo test, REPO-MAP line. Keep files under 500 lines.
Test: fixtures for pending, green, stale sha.

Outcome: done 2026-12-19; tools/ci/coord-branch-gate.ts adds the `branch gates` block to `coord:show` (coord-branch-gate.test.ts).

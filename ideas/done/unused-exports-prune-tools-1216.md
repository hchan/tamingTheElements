---
status: done
added: 2026-12-16
sim: no
priority: low
---
# Prune unused exports in tools scripts

Scan (`.scratch/unused-exports-prune-tools-1216/find.mjs`: every `export` in tools/ci/*.ts and tools/gen/*.ts, word-matched against all tracked
src, tests, tools, e2e, package.json, .claude files outside its own file; docs and ideas not counted) found 368 unreferenced exports (mostly types).
20 constants in 13 non-entry-point files (no `process.argv`) lost the `export` keyword; each is used inside its file (2+ occurrences). Types were left alone.

Pruned: BRANCH_LIST_MAX, DEFAULT_TEST_TIMEOUT_S, DIED_LOG_LINES, INFRA_TAIL_LINES, STALE_HEARTBEATS, GATE_FAST_COMMAND, TICK_STALE_MS,
NIGHTLY_MAX_RUN_MS, NOT_RUN_REPORT_STREAK, REGATE_IN_WINDOW_FROM_H, LOCK_WAIT_MS, MERGE_TIMEOUT_MS, NET_TIMEOUT_MS, PUSH_NET_TIMEOUT_MS,
PUSH_LEASE_POLL_MS, EMPTY_LOG_TAIL_LINES, CHEAP_CHECK_LOAD_CAP, CHEAP_CHECK_MAX_WAIT_MS, CHEAP_CHECK_POLL_MS, SLOW_CHECK_MS.

Remaining: about 348 unreferenced exports (types, constants and functions in entry-point files). Left for a later pass.

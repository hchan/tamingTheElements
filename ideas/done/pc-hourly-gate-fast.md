---
status: done
merge: 13634585a
size: S
added: 2026-11-30
---
# Hourly gate:fast on the PC from the coordinator tick

Owner 2026-11-29: optimistic CI runs almost everything on the 4060. Add an hourly `gate:fast` (affected core/repo tests, lint of changed files, typecheck, depcruise) on the PC `cpu-short` lane, submitted by `pc:gate tick` once per hour in addition to the 30-minute `gate:commit`; result recorded in the pc-gate status and history. Pure scheduling function in tools/ci/pc-gate-logic.ts with a test; after pc-gate-stale-alarm and red-notice-pc-to-mac (shared pc-gate.ts).

Acceptance: a tick at :00 with no hourly run in the last 55 min submits one; a tick 10 min later does not. No src/core. No laptop gates; PC via the router only.

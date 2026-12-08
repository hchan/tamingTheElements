---
status: done
added: 2026-11-28
priority: medium
sim: no
shipped: 2026-11-28
size: S
---

# launch-cap-measure-load-delta

Shipped: measurement tool (`always5-metrics.ts launch`) and test; cap unchanged because no launch rows exist yet (see Progress).

**Goal:** Measure the per-builder load1 delta (before and after launch, 5+ launches) and raise the launch cap above 28 if small.

**Why:** Builders' typecheck, eslint and vitest bursts are the real load; the cap may be too conservative.

**Acceptance:** Measurements (labelled as such) are recorded in the idea; cap constant changed in one place if justified, test imports it.

## Findings

- The launch cap is prose in `.claude/rules/coordinator-loop.md` (rule 3), not a constant, so there is nothing for a test to import yet.
- `tools/ci/load-check.ts` defaults to the core count.
- Still needed: 5+ rows `{launchAt, load1Before, load1After2min}` appended by the coordinator to the always5 metrics file; only then can the cap be changed (labelled as measurement).

## Progress (2026-11-28, builder)

- Measurement: 0 launch rows exist; always5-metrics.jsonl has 4 samples (load1 2.4 to 21.3, 132-144 worktrees) and no before/after pairs. Mac load1 was 30 at 15:39 with builders running (measurement). The prose cap in coordinator-loop.md is 20, not 28.
- Added `tools/ci/always5-metrics.ts launch` (reads `tte-gate/launch-load.jsonl` rows `{launchAt, load1Before, load1After2min}`, prints n, median, max delta; says keep the cap below `MIN_LAUNCH_ROWS` = 5) plus a test. Cap NOT changed: no data; the cap is prose in a rules file (shared), not a constant.
- Next: coordinator appends 5+ rows, runs `always5-metrics.ts launch`, then decides the cap.

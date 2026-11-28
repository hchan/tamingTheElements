---
status: idea
added: 2026-11-28
priority: medium
sim: no
size: S
---

# launch-cap-measure-load-delta

**Goal:** Measure the per-builder load1 delta (before and after launch, 5+ launches) and raise the launch cap above 28 if small.

**Why:** Builders' typecheck, eslint and vitest bursts are the real load; the cap may be too conservative.

**Acceptance:** Measurements (labelled as such) are recorded in the idea; cap constant changed in one place if justified, test imports it.

## Findings

- The launch cap is prose in `.claude/rules/coordinator-loop.md` (rule 3), not a constant, so there is nothing for a test to import yet.
- `tools/ci/load-check.ts` defaults to the core count.
- Still needed: 5+ rows `{launchAt, load1Before, load1After2min}` appended by the coordinator to the always5 metrics file; only then can the cap be changed (labelled as measurement).

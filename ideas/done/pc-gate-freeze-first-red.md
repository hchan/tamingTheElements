---
status: done
added: 2026-11-30
size: S
sim: no
---
# PC gate: freeze main on the first red verdict

Parent: [hourly-pc-gate-and-e2e-comms](../brainstorm/hourly-pc-gate-and-e2e-comms.md). Cadence baseline: per-merge gate:fast; gate:commit hourly on the PC only if main changed (quiet 22:30-07:00); full e2e nightly on the PC, then the 02:00 push.

## Goal
Change freezeFor (pc-gate-logic.ts L112-117) so any red verdict freezes with reason 'red on main'; drop the 90-min ageing (RED_FREEZE_MS, AGED_FREEZE_REASON) and the 3-file rule becomes moot. Lift on pass; not-run and unreachable keep the freeze (L128, L163-164 unchanged). Reason: under hourly cadence a red is already up to ~80 min old when seen; 90 more min lets ~2.5 h of merges stack. merge:queue keeps refusing non --fix rows (freezeRefusal).

## Files
tools/ci/pc-gate-logic.ts (freezeFor only), tests/repo/process-scenarios.test.ts (scenario c), tests/repo/pc-gate-supersede.test.ts if it pins the old rule

## Test that fails without the change
A single-file fresh red gives freeze.on true (today false until aged or 3 files).

## Acceptance
Test passes; scenarios and supersede tests updated and green. `pnpm gate:fast` green; no package.json, docs/REPO-MAP.md or src/core/index.ts edit; no sim claim.

## Dependency order
Wave B. After pc-gate-hourly-cadence (same file pc-gate-logic.ts).

## Parallel
Not parallel with pc-gate-hourly-cadence or pc-gate-retire-hourly-fast; parallel with all e2e and docs slices.

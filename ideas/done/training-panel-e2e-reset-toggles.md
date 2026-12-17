---
status: done
added: 2026-11-29
sim: no | size: S | blocked-by: none
---

# Training panel e2e: Reset position and panel toggles

Slice C of [sf-training-mode](../in-progress/sf-training-mode.md). A Playwright spec that clicks Reset position and each panel toggle on the #training page and asserts the state change.

Files: `tests/e2e/training-panel.spec.ts` (register in `tools/ci/test-tiers.json` only if a new spec; that file is shared, one builder at a time).
Acceptance: spec passes via `pnpm e2e -- training-panel`; gate:commit green.

Progress: 2026-11-29 added toggle and Reset test to tests/e2e/training-panel.spec.ts (spec already registered P2); fixed stale button count 3 to 5.

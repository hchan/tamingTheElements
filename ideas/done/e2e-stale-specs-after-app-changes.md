---
status: done
added: 2026-11-30
---

# Full e2e: four specs assert values the app has since changed

Cause class: real test reds (spec out of date or a real regression); fast failures, not timeouts. Job raw-20261130-121709-full-1ba9e4 (HEAD eaf7055b8b). None of these specs appears in `tools/ci/known-red.json`.

Evidence:
- `tests/e2e/parity/golden-paths.spec.ts:248` (two cases, v0-with-params and v0-settings-strings): `save.schemaVersion` expected 1, received 2 (the save schema moved on; the spec and docs/SAVE-FORMAT.md disagree).
- `tests/e2e/training-panel.spec.ts:8`: `#trainingPanel button` expected 5, received 7.
- `tests/e2e/idle-motif.spec.ts:58`: motifRot peak expected < 0.5, received 0.507 (threshold-edge flake or a motif change).
- `tests/e2e/arcade-tag.spec.ts:49`: Tab-order list deep-equality differs in one entry (picker changed).

Next: run each on current main with `pnpm e2e -- <spec>` (one router job), then update the expectation or fix the app; idle-motif needs repeat runs to tell flake from drift.

Update 2026-12-01: training-panel is fixed (main already carries the 7-button expectation and the 1280x800 viewport, commits 73245e9b7 and cf24ec134; e2e-training-panel-button-count verified it). Remaining: golden-paths schemaVersion, idle-motif, arcade-tag.

Update 2026-12-01 (e2e-stale-specs-after-app-changes): golden-paths schemaVersion is fixed (main already expected 2; the spec now imports SAVE_SCHEMA_VERSION so it cannot go stale; docs/SAVE-FORMAT.md already says v2). training-panel already fixed. Remaining: idle-motif and arcade-tag, owned by other builders.

Done: 46ec63c94

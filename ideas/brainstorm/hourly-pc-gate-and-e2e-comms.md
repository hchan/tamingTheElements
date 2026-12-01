---
status: idea
added: 2026-11-30
size: M
sim: no
---
# Hourly PC gate and e2e communication

Parent of the slices below (plan: coordinator scratch, 2026-11-30).

## Cadence baseline
- Builders and each merge: `gate:fast` only.
- `gate:commit` on the PC hourly, only if main changed; quiet 22:30-07:00.
- Full e2e nightly on the PC, then the 02:00 push.

## Coordinator decisions (decided while the owner was away; the owner may overrule)
1. A PC-gate freeze blocks the 02:00 push (today pcGate is note-only, OPTIMISTIC-CI.md L125): nightly-push refuses when a freeze is on for a sha contained in the push. Owned by [nightly-push-blocked-by-gate-freeze](nightly-push-blocked-by-gate-freeze.md).
2. Risky rows (src/core, goldens, baselines, sim data, test config, package.json) get a full `gate:commit` on the PC in the builder worktree (`check:builder --pc-only`) before merge; everything else rides the hourly gate.
3. The hourly `gate:fast` job and its test are deleted (pc-gate-retire-hourly-fast). Note: merge:queue refuses diffs that delete tests, so the commit needs the explicit deleted-tests acknowledgement.

## Slices and order
Wave A (parallel): [pc-gate-hourly-cadence](../done/pc-gate-hourly-cadence.md), [e2e-result-contract](e2e-result-contract.md), [docs-cadence-table-optimistic-ci](docs-cadence-table-optimistic-ci.md), [check-builder-pc-only](../done/check-builder-pc-only.md).

Wave B: [pc-gate-freeze-first-red](../done/pc-gate-freeze-first-red.md) then [pc-gate-retire-hourly-fast](pc-gate-retire-hourly-fast.md) (both after pc-gate-hourly-cadence, serial: same file); [e2e-router-writes-result](../done/e2e-router-writes-result.md), [e2e-exit-table-doc-test](e2e-exit-table-doc-test.md), [builder-result-e2e-json](builder-result-e2e-json.md) (after e2e-result-contract).

Wave C (docs, one file each, after docs-cadence-table-optimistic-ci): [docs-rule9-replace](docs-rule9-replace.md), [docs-wp-implementer-gate-fast](docs-wp-implementer-gate-fast.md), [docs-pool-launch-gate-fast](docs-pool-launch-gate-fast.md), [docs-testing-cadence-links](docs-testing-cadence-links.md), [docs-gpu-pc-cadence-link](../done/docs-gpu-pc-cadence-link.md), [docs-claude-md-cadence-link](../done/docs-claude-md-cadence-link.md), [docs-process-flow-cadence](../done/docs-process-flow-cadence.md) (after e2e-exit-table-doc-test), [builder-result-drop-fallback-label](builder-result-drop-fallback-label.md) (after builder-result-e2e-json).

Last: [docs-cadence-links-test](docs-cadence-links-test.md). Later: [pc-gate-notify-e2e-result](../done/pc-gate-notify-e2e-result.md).

Follow-ups (after pc-gate-freeze-first-red): [pc-gate-red-to-fix-brief](../done/pc-gate-red-to-fix-brief.md), [nightly-push-blocked-by-gate-freeze](nightly-push-blocked-by-gate-freeze.md).

The cpu-slot fallback is removed by this epic, so the marker/re-queue work in cpu-slot-fallback-requeue is superseded.
Wave A (parallel): [pc-gate-hourly-cadence](pc-gate-hourly-cadence.md), [e2e-result-contract](e2e-result-contract.md), [docs-cadence-table-optimistic-ci](../done/docs-cadence-table-optimistic-ci.md), [check-builder-pc-only](check-builder-pc-only.md).
Wave A (parallel): [pc-gate-hourly-cadence](pc-gate-hourly-cadence.md), [e2e-result-contract](../done/e2e-result-contract.md), [docs-cadence-table-optimistic-ci](docs-cadence-table-optimistic-ci.md), [check-builder-pc-only](check-builder-pc-only.md).
Wave C (docs, one file each, after docs-cadence-table-optimistic-ci): [docs-rule9-replace](docs-rule9-replace.md), [docs-wp-implementer-gate-fast](docs-wp-implementer-gate-fast.md), [docs-pool-launch-gate-fast](docs-pool-launch-gate-fast.md), [docs-testing-cadence-links](docs-testing-cadence-links.md), [docs-gpu-pc-cadence-link](docs-gpu-pc-cadence-link.md), [docs-claude-md-cadence-link](docs-claude-md-cadence-link.md), [docs-process-flow-cadence](../done/docs-process-flow-cadence.md) (after e2e-exit-table-doc-test), [builder-result-drop-fallback-label](builder-result-drop-fallback-label.md) (after builder-result-e2e-json).
Wave A (parallel): [pc-gate-hourly-cadence](../done/pc-gate-hourly-cadence.md), [e2e-result-contract](../done/e2e-result-contract.md), [docs-cadence-table-optimistic-ci](../done/docs-cadence-table-optimistic-ci.md), [check-builder-pc-only](../done/check-builder-pc-only.md).
Wave C (docs, one file each, after docs-cadence-table-optimistic-ci): [docs-rule9-replace](docs-rule9-replace.md), [docs-wp-implementer-gate-fast](docs-wp-implementer-gate-fast.md), [docs-pool-launch-gate-fast](docs-pool-launch-gate-fast.md), [docs-testing-cadence-links](docs-testing-cadence-links.md), [docs-gpu-pc-cadence-link](../done/docs-gpu-pc-cadence-link.md), [docs-claude-md-cadence-link](../done/docs-claude-md-cadence-link.md), [docs-process-flow-cadence](docs-process-flow-cadence.md) (after e2e-exit-table-doc-test), [builder-result-drop-fallback-label](builder-result-drop-fallback-label.md) (after builder-result-e2e-json).
Wave A (parallel): [pc-gate-hourly-cadence](../done/pc-gate-hourly-cadence.md), [e2e-result-contract](../done/e2e-result-contract.md), [docs-cadence-table-optimistic-ci](../done/docs-cadence-table-optimistic-ci.md), [check-builder-pc-only](../done/check-builder-pc-only.md).
Wave A (parallel): [pc-gate-hourly-cadence](../done/pc-gate-hourly-cadence.md), [e2e-result-contract](../done/e2e-result-contract.md), [docs-cadence-table-optimistic-ci](../done/docs-cadence-table-optimistic-ci.md), [check-builder-pc-only](../done/check-builder-pc-only.md).
Wave C (docs, one file each, after docs-cadence-table-optimistic-ci): [docs-rule9-replace](docs-rule9-replace.md), [docs-wp-implementer-gate-fast](docs-wp-implementer-gate-fast.md), [docs-pool-launch-gate-fast](docs-pool-launch-gate-fast.md), [docs-testing-cadence-links](docs-testing-cadence-links.md), [docs-gpu-pc-cadence-link](../done/docs-gpu-pc-cadence-link.md), [docs-claude-md-cadence-link](../done/docs-claude-md-cadence-link.md), [docs-process-flow-cadence](docs-process-flow-cadence.md) (after e2e-exit-table-doc-test), [builder-result-drop-fallback-label](builder-result-drop-fallback-label.md) (after builder-result-e2e-json).
Wave B: [pc-gate-freeze-first-red](pc-gate-freeze-first-red.md) then [pc-gate-retire-hourly-fast](pc-gate-retire-hourly-fast.md) (both after pc-gate-hourly-cadence, serial: same file); [e2e-router-writes-result](e2e-router-writes-result.md), [e2e-exit-table-doc-test](e2e-exit-table-doc-test.md), [builder-result-e2e-json](builder-result-e2e-json.md) (after e2e-result-contract).
Wave C (docs, one file each, after docs-cadence-table-optimistic-ci): [docs-rule9-replace](docs-rule9-replace.md), [docs-wp-implementer-gate-fast](docs-wp-implementer-gate-fast.md), [docs-pool-launch-gate-fast](docs-pool-launch-gate-fast.md), [docs-testing-cadence-links](../done/docs-testing-cadence-links.md), [docs-gpu-pc-cadence-link](../done/docs-gpu-pc-cadence-link.md), [docs-claude-md-cadence-link](../done/docs-claude-md-cadence-link.md), [docs-process-flow-cadence](docs-process-flow-cadence.md) (after e2e-exit-table-doc-test), [builder-result-drop-fallback-label](builder-result-drop-fallback-label.md) (after builder-result-e2e-json).
Wave C (docs, one file each, after docs-cadence-table-optimistic-ci): [docs-rule9-replace](docs-rule9-replace.md), [docs-wp-implementer-gate-fast](docs-wp-implementer-gate-fast.md), [docs-pool-launch-gate-fast](docs-pool-launch-gate-fast.md), [docs-testing-cadence-links](../done/docs-testing-cadence-links.md), [docs-gpu-pc-cadence-link](docs-gpu-pc-cadence-link.md), [docs-claude-md-cadence-link](docs-claude-md-cadence-link.md), [docs-process-flow-cadence](docs-process-flow-cadence.md) (after e2e-exit-table-doc-test), [builder-result-drop-fallback-label](builder-result-drop-fallback-label.md) (after builder-result-e2e-json).
Wave B: [pc-gate-freeze-first-red](pc-gate-freeze-first-red.md) then [pc-gate-retire-hourly-fast](pc-gate-retire-hourly-fast.md) (both after pc-gate-hourly-cadence, serial: same file); [e2e-router-writes-result](e2e-router-writes-result.md), [e2e-exit-table-doc-test](../done/e2e-exit-table-doc-test.md), [builder-result-e2e-json](builder-result-e2e-json.md) (after e2e-result-contract).
Wave C (docs, one file each, after docs-cadence-table-optimistic-ci): [docs-rule9-replace](docs-rule9-replace.md), [docs-wp-implementer-gate-fast](docs-wp-implementer-gate-fast.md), [docs-pool-launch-gate-fast](docs-pool-launch-gate-fast.md), [docs-testing-cadence-links](docs-testing-cadence-links.md), [docs-gpu-pc-cadence-link](docs-gpu-pc-cadence-link.md), [docs-claude-md-cadence-link](docs-claude-md-cadence-link.md), [docs-process-flow-cadence](docs-process-flow-cadence.md) (after e2e-exit-table-doc-test), [builder-result-drop-fallback-label](builder-result-drop-fallback-label.md) (after builder-result-e2e-json).
Wave B: [pc-gate-freeze-first-red](pc-gate-freeze-first-red.md) then [pc-gate-retire-hourly-fast](pc-gate-retire-hourly-fast.md) (both after pc-gate-hourly-cadence, serial: same file); [e2e-router-writes-result](e2e-router-writes-result.md), [e2e-exit-table-doc-test](e2e-exit-table-doc-test.md), [builder-result-e2e-json](../done/builder-result-e2e-json.md) (after e2e-result-contract).

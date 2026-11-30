---
status: done
added: 2026-11-30
sim: no
size: S
---

# cpu-slot-cancel-message-merged-branch

## Problem
cpu-slot exits 76 when a waiting gate's branch is already merged (or queued). The stderr line is shared with the queued case and ends in "gate not run", which builders read like a gate failure. It should say plainly that the gate was skipped because the branch is already merged, not that anything failed.

## Evidence
- tools/ci/cpu-slot-cancel.ts:22 reason: `branch X is already merged into main`; :23 queued variant.
- tools/ci/cpu-slot.ts:171 `cpu-slot: cancelled, ${m}; gate not run` and exit code EXIT_CPU_SLOT_CANCELLED = 76 (cpu-slot.ts:17).
- Note: the merged reason is already distinct from the queued one; only the wording and the "skipped, not failed" signal are missing.

## Proposed fix
For the merged reason print `cpu-slot: already merged, gate skipped (exit 76, not a failure and not a pass)`; keep a separate line for the queued reason. Keep exit 76.

## Test that fails without it
In tests/repo/cpu-slot.test.ts drive `onCancel` with the merged reason and assert the output contains "already merged, gate skipped" (today it prints "cancelled, ...; gate not run").

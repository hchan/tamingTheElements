---
status: done
added: 2026-12-10
priority: medium
---

# nightly-e2e.ts reads the precheck result with readPrecheckChecked

Slice of ideas/brainstorm/nightly-precheck-frozen-callers.md (nightly-push.ts callers stay open there).

## Done
- Not-run reason (submit, red precheck): a corrupt precheck file appends `(precheck result unreadable: <file>: <why>)`; valid file text unchanged.
- `status()`: one `precheck: unreadable <file>: <why>` line, and the describe, stale-red and rerun lines are skipped.
- Test: tests/repo/nightly-e2e-precheck-checked.test.ts (4 cases; 2 fail with the change reverted: `expected [] to have a length of 1`, and reason lacks `nightly-precheck.json`).

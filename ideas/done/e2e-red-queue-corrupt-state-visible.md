---
status: done
added: 2026-12-02
---

# Make a corrupt e2e-red-queue.json visible instead of silently empty

## Problem
`loadState` in `tools/ci/e2e-red-queue.ts` returns `EMPTY` for any read or parse error, so a corrupt file drops all queued reds and the next save overwrites it. Pinned by `it.fails` `// KNOWN-BUG:e2e-red-queue-corrupt-state-silent` in `tests/repo/e2e-red-queue-state.test.ts` (see done/e2e-red-queue-state-test).

## Proposed fix
ENOENT returns EMPTY; any other error writes a stderr line and copies the file to `e2e-red-queue.json.corrupt` before returning EMPTY (or throws).

## Test
Remove `it.fails` from the pinned test; it must then pass.

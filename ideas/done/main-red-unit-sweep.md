---
status: done
priority: high
added: 2026-12-12
---

# Sweep main for red unit and dom tests the per-merge checks missed

## Problem

Per-merge checks missed red unit/dom tests on main. A full sweep after merging main (default projects plus `--project dom`) found, before the fix: unit 2 failed files (2 tests of 25632), dom 0 failed (176 files, 1219 tests). The other reds were already fixed by main-red-repo-tiers and main-red-dom-mocks.

Reds found:
- tests/repo/storage-keys-unique.test.ts: `tte.firstRunHint` held by both FIRST_RUN_KEY (first-run-hint.ts) and FIRST_RUN_FLAG (keys-moved-note.ts, deliberate mirror).
- tests/repo/ideas-no-todo-body.test.ts: this idea file's own TODO placeholder body.

## Proposed fix

Allowlist FIRST_RUN_FLAG as a documented mirror in storage-keys-unique; fill in this idea body. No src/core, golden, baseline or sim-data reds were found.

## Test

`pnpm exec vitest run` and `pnpm exec vitest run --project dom` are green (the default run also prints an unrelated Firefox browser-project launch error from the sandbox, not a test failure).

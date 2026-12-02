---
status: idea
added: 2026-12-02
---

# Ideas housekeeping 2026-12-02

## Problem

`pool:check --next` lists resolved ideas that are still open in ideas/brainstorm, which inflates the brainstorm count.

## Proposed fix

Verify each listed idea is resolved on main, move it to ideas/done with a "Resolved by" note.

## Test

`tests/repo/ideas-queue.test.ts` passes and `pool:check --next` no longer lists the moved slugs.

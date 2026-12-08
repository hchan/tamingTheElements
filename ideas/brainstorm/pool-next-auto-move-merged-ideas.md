---
status: idea
added: 2026-12-02
sim: no
size: S
priority: medium
---

# pool:check --next: act on "merged but idea not moved to done"

## Problem

`pool:check --next` prints `<slug>: merged but idea not moved to done (...)` (tools/ci/pool-check.ts:530) for ideas whose implementing merge is on main while the file still sits in ideas/brainstorm. Nothing acts on the line, so the ready list keeps carrying stale ideas and they reappear every tick.

## Proposed fix

Add a coordinator tick step (tools/ci/coord-tick.ts) that, for each such slug, runs `pnpm idea:move <slug> done` in a worktree and sends the rename through `merge:queue`, once per tick, skipping any idea that is dirty or claimed. Alternative: merge:queue moves the idea named in the merged branch's `(<slug>)` subject itself.

## Test

tests/repo/pool-next-unmoved-move.test.ts: fixture repo with an implementing merge `(foo)` and ideas/brainstorm/foo.md; the new step moves it to ideas/done with `status: done`, and a second run is a no-op.

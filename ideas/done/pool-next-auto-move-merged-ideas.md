---
status: done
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

## Progress

- DONE: tools/ci/idea-move-stale.ts (`moveMergedIdeas(root)`, standalone `tsx tools/ci/idea-move-stale.ts [--dry-run]`) moves brainstorm ideas named by a `Merge <slug> (` subject on main to ideas/done with `status: done`, skipping dirty files; test tests/repo/pool-next-unmoved-move.test.ts.
- DONE: wired into tools/ci/coord-tick.ts as `staleMoveLineOf`: when `pool:check --next` reports stale ideas the tick prints `stale-ideas-move: N (run: tsx tools/ci/idea-move-stale.ts in a worktree)` (the tick runs in the main checkout, so it never moves files itself); test in tests/repo/coord-tick.test.ts.
- DONE (idea-move-stale-enobufs-and-claims): idea-move-stale.ts reads `git log --merges --format=%s` with a 64 MiB maxBuffer (the dry run crashed with `spawnSync git ENOBUFS` on main) and skips ideas with a claim lock, reporting them in `skippedClaimed`; tests in tests/repo/pool-next-unmoved-move.test.ts.
- DONE (mover commits in a worktree; queueing stays manual until merge-queue thaws): `tsx tools/ci/idea-move-stale.ts --commit` commits the renames in a linked worktree (refused in the main checkout); test in tests/repo/pool-next-unmoved-move.test.ts.

Evidence (2026-12-14): every Progress line above is DONE; tools/ci/idea-move-stale.ts, tests/repo/pool-next-unmoved-move.test.ts and `staleMoveLineOf` in tools/ci/coord-tick.ts exist on main (last touched by 63ce0e5fc, c9fafee2d, ce59c79aa). Nothing open.

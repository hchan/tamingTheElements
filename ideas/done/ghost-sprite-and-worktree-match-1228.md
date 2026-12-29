---
status: done
class: bug
added: 2026-12-28
priority: medium
size: small
sim: no
---
# No ghost is made of a hero with no picture, and a branch name no longer matches a longer one's worktree

## Goal

Two small faults. A KO or tag ghost could be copied from a hero the last frame did not show, so it was invisible or an old
picture. The merge tools found a branch's worktree by a text search, so `foo` also matched the worktree of `foo-2`.

## Files

- `src/game/views/pose-layer.ts`
- `src/game/views/pose-layer-ko-unseen.test.ts`
- `src/game/views/pose-layer-withdrawn.test.ts`
- `src/game/hud/tag-view.ts`
- `src/game/hud/tag-view.test.ts`
- `tools/ci/merge-queue-worktree.ts`
- `tools/ci/merge-queue-durations.ts`
- `tools/ci/mq-add.ts`
- `tools/ci/mq-auto-merge-main.ts`
- `tests/repo/merge-queue-worktree.test.ts`

## Outcome

Never on the match's first tick. The unshown hero was one on the bench (knocked out by a wound pulse, so its old picture fell
where its partner now stood), one felled by thorns on the tick it tagged in, or one whose wound pulsed on the tick it tagged
out. The KO ghost and the leaving ghost of a tag are now made only of a hero the last frame drew on stage
(`src/game/views/pose-layer-ko-unseen.test.ts`, `src/game/hud/tag-view.test.ts`).

All worktree lookups now match the whole `branch refs/heads/<name>` line. Before, a merged branch with no worktree of its own
could have the clean worktree of a longer-named branch removed, or main merged into it
(`tests/repo/merge-queue-worktree.test.ts`).

No screenshot: the fix was checked with the real sim and fake images in unit tests only.

---
status: done
added: 2026-12-01
---

# Ideas tests tolerate a missing ideas/in-progress folder

## Problem

git does not track empty folders. When ideas/in-progress/ is empty, a fresh worktree has no such folder and
tests/repo/ideas-queue.test.ts fails with ENOENT (scandir) at collection time. Four builders reported it on 2026-12-01.

## Proposed fix

Tolerant read, not a `.gitkeep`: a `.gitkeep` is one more file every ideas tool and test must skip, and it would be lost
again the moment someone removes it. New helper tests/repo/ideas-folders.ts: `ideaMdFiles` returns [] for a missing folder and
`ideaFolders` counts in-progress as present. The tools under tools/ci already guard with `existsSync` (idea-move, ideas-shipped,
ideas-stale, idea-claim mkdirs it); ideas-links and ideas-shipped tests already tolerate it.

## Test

tests/repo/ideas-folders.test.ts builds a fake ideas/ without in-progress under .scratch/. The old ideas-queue test failed
with ENOENT in this worktree (confirmed); the new one passes.

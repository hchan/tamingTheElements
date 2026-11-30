---
status: done
added: 2026-11-29
---

# merge:queue must refuse to land conflict markers

tools/ci/merge-queue.ts afterMerge() returned 5 on "conflict markers found" without `git reset --hard <pre-merge sha>`, so the merge commit stayed on main (dc42570f0 landed markers in ideas/brainstorm/wraith-shimmer-screenshot.md; five later merges also logged rc=5 and still landed). Second bug: the ideas-only union path logged "bodies unioned" yet committed raw diff3 text (including a `||||||| <sha>` section).

Fix: on rc=5 reset main to the pre-merge sha (branch kept, other worktrees untouched); the union path yields a real union or falls through to rc=5; the marker check also catches the `|||||||` separator. Tests in tests/repo.

Merged: 5f1d1b4d7 (Merge merge-queue marker refuse and reset (merge-queue-marker-refuse-land))

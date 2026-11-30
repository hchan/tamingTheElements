---
status: done
added: 2026-11-28
---

# merge:queue safety: new-red guard and ideas-only conflicts

Twice on 2026-11-28 `merge:queue` landed a merge whose cheap check FAILED and main went red (a typecheck error, a DOM test), both caused by the merged branch.

1. New-red guard: on a failed check, re-run the failing step on the pre-merge first parent (throwaway worktree in `.scratch/`). Passes there: `git reset --hard <pre>` (only if HEAD is still our merge), print `merge:queue: reverted; new red: <step>`, exit 7. Fails there too: keep the merge, message says pre-existing.
2. Ideas-only conflicts: when every conflicted path is under `ideas/`, union the bodies, keep one front matter with `status:` matching the folder, and continue. Any other conflict still aborts (exit 4).

Logic lives in `tools/ci/merge-queue-pure.ts`; tests in `tests/repo/merge-queue-safety.test.ts`. Docs: `docs/OPTIMISTIC-CI.md`.

Shipped: guard and ideas-only conflict auto-resolve merged in 1338ffc80 (in main, 2026-11-28).

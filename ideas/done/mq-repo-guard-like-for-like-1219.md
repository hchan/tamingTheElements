---
status: done
added: 2026-12-19
priority: high
sim: no
size: S
---

# merge:queue repo guard compares like for like

`repoTestsGuard` ran the merged tests/repo suite in the main checkout but the baseline in a clean worktree, so tests reading untracked files (the imgWorkArea xcf count) looked like new reds and reverted an idea-only branch (rc 21, 2026-12-19). Fix: fresh reds are re-run in a clean worktree of the merged commit and kept only when still red there; an unreadable re-run keeps them (fail closed). Files: `tools/ci/merge-queue-repo-guard.ts`, `tools/ci/merge-queue.ts`, `tests/repo/merge-queue-repo-guard.test.ts`.

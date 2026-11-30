---
status: done
sim: no
size: S
added: 2026-11-30
---

# cpu-fallback lints files main already fixed

`tools/ci/cpu-fallback.ts` diffed the worktree against the CURRENT main tip, so a branch cut before a main fix listed files it never touched (a docs-only builder saw 17 lint errors in two test files main had already fixed). Compute the changed set from the merge-base of main and HEAD instead, lint only those files, and print the merge-base sha and the file list.

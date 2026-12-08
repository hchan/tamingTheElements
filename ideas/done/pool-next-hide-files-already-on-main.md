---
status: done
added: 2026-11-29
---

# pool:check --next hides ideas whose Files already changed on main

Remainder of the pool-check-next-launchable-only addendum. Parse the `Files:` line of an idea, and hide the idea when `git log` shows a commit since the idea was added touching all listed files. Files: `tools/ci/pool-check-next.ts`, `tools/ci/pool-check.ts`, `tests/repo/pool-next.test.ts`.

## Progress

- 2026-11-29: `finishedReason` now also hides ideas whose `## Progress` section has a line with "HARD STOP", "blocked" or "already on main" (`progressStop`, tests in tests/repo/pool-next.test.ts). The Files-vs-git-log part of this idea is NOT done, so the idea stays in brainstorm.
- 2026-11-29: Files-vs-git-log half done: `ideaFiles`, `allFilesTouchedSince` and an optional `filesOnMain` arg of `finishedReason` (wired through `shippedReason` for `--next` only, not `--claim`); tests use a temp git repo. Heuristic: any commit since `added:` touching all listed files hides the idea.

Progress (2026-11-29, stale sweep): both halves shipped (merge on main); moved to done.

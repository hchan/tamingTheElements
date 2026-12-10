---
status: done
sim: no
size: S
added: 2026-12-08
---

# coord-worktrees-real-git and builder-result-file use scratchGit

`tests/repo/coord-worktrees-real-git.test.ts` has a module-level `git(cwd, ...args)` and `tests/repo/builder-result-file.test.ts` has an `init` plus a commit with inline `-c user.*`. Replace both with `scratchGit` from `tests/repo/scratch-git-testkit.ts`. The custom-env helper in builder-result-file stays.

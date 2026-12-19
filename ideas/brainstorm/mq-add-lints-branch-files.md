---
status: idea
added: 2026-12-18
sim: no
size: S
priority: high
---

# mq-add lints the main checkout's copy, so a lint fix can never pass it

`tools/ci/mq-add.ts:180` lints `d.diff(branch)` paths with `eslint` run in `process.cwd()` (line 247). Run from the main checkout it lints main's (still broken) files and refuses a lint fix (rc 70); run from the worktree, `merge:queue` refuses because the checkout is not on main. Seen 2026-12-18 on fix-lint-audit-1218 (merged via `pnpm merge:queue --fix` directly instead).

Fix: run the lint in the branch's worktree (as the ideas-tests path at line 270 already finds it), or lint `git show <branch>:<file>` via `--stdin --stdin-filename`. Test: a fake deps run where main's file is red and the branch's is clean must queue, not refuse.

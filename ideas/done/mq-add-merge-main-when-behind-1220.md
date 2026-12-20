---
status: done
class: process
added: 2026-12-19
priority: medium
---

# mq-add merges main into a behind branch before queueing

A branch queued while behind main failed the merge queue with rc=20 (stale) and cost a human round trip (M10c lost about 30 min).

## Outcome

`tools/ci/mq-add.sh` now runs `tools/ci/mq-add-merge-main.ts` right after the ahead check. When the branch is behind main it runs `git merge main`
in that branch's own worktree (never the main checkout) and prints `mq-add: merged main into <branch> (N commits behind)`, then queues as before.
A conflict (merge aborted) or an uncommitted worktree queues nothing, prints `mq-add: NOT queued (stale, conflicts in: <files>)` (or the
uncommitted-changes variant) and exits 4. A branch with no worktree is left to the existing stale-base check (exit 74).
`~/claudetmp/mq-add.sh` is now a one-line wrapper that execs the repo copy. Test: `tests/repo/mq-add-merge-main.test.ts` (injected git: clean,
conflict, dirty, up-to-date, no worktree; real git through the script: conflict, clean, dirty).

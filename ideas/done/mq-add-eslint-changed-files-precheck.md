---
status: done
added: 2026-11-29
---

# mq-add-eslint-changed-files-precheck

`mq-add.sh` should run eslint on the branch's changed files before queuing, so lint errors do not surface only at merge time as an rc=7 revert. Example: `tests/repo/stop-agent-pool-hook.test.ts` was queued with a `no-confusing-void-expression` error and the merge was reverted.

Fix idea: in `mq-add.sh`, list files changed against main (`git diff --name-only main...<branch>`, filtered to lintable extensions) and run eslint on them; refuse to queue on failure and print the errors. Keep it cheap (changed files only, the same set the merge check uses). Test: a branch with a known lint error is refused; a clean branch is queued.

Done 2026-11-29: duplicate of ideas/done/mq-add-eslint-changed-files.md. Already shipped in tools/ci/mq-add.ts (rc 4 on eslint failure, lintable changed files from `git diff main...<branch>`); tests in tests/repo/mq-add.test.ts ("refuses a branch whose changed files fail eslint with rc 4", "queues a lint-clean branch"). No code change needed.

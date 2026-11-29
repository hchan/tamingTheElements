---
status: done
added: 2026-11-29
sim: no
---

# mq-add: report 0-ahead branches loudly

`tools/ci/mq-runner.ts` skips branches with nothing ahead of main and only prints `mq: skip <branch> (0 ahead or missing)` to its own stdout; `tools/ci/mq-add.ts` queues them without any check. A builder that forgot to commit therefore vanishes silently.

Fix: in `mq-add.ts` run `git rev-list --count main..<branch>` before queueing and refuse with a one-line reason (`refused <branch>: 0 commits ahead of main, commit first`) and a non-zero rc; keep the runner's skip line but also append it to the runner log. Both scripts are in the repo, so a test in `tests/repo/mq-add.test.ts` can cover it. See [mq-add-ergonomics](../done/mq-add-ergonomics.md).

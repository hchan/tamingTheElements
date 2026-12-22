---
status: done
added: 2026-12-17
sim: no
priority: medium
---
# mq rc=4 conflict row names the conflicting files

Goal: the rc=4 line in mq-runner.log lists the conflicting paths (and flags a modify/delete conflict on a tracked test file). Why: ae3ff rc=4 on 2026-12-17 was a modify/delete on tests/repo/merge-queue-worktree.test.ts, found only by merging main by hand. Test: tests/repo case on a temp repo with a modify/delete conflict. Files: tools/ci/merge-queue*.ts, tools/ci/mq-runner.ts (serialise after mq-rc21-names-failing-test).

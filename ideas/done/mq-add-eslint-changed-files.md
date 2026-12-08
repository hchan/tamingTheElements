---
status: done
added: 2026-11-29
sim: no | size: S | blocked-by: none
---

# mq-add runs eslint on changed files before queueing

The picker-wipe test landed with a no-regex-spaces error (rc=1) because mq-add queued without linting. mq-add should run eslint on the branch's changed files and refuse to queue on a non-zero exit, printing the errors. Files: the mq-add tool under tools/ci, its test. Test: a branch with a lint error is refused, a clean one queues.

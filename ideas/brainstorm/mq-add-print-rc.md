---
status: idea
added: 2026-11-30
sim: no
size: S
---

# mq-add.sh waits for the runner and prints the rc

After queueing, `mq-add.sh` should wait for the queue runner to finish that entry and print its exit code (rc), so a builder sees merged or refused without polling. Related: `mq-add-print-runner-rc`, `mq-add-wait-for-merge`; check overlap first and merge into one if identical. Test: stub runner returning rc 0 and rc 8.

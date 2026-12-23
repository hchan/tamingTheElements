---
status: done
added: 2026-12-23
priority: high
size: S
sim: no
class: chore
---
# mq-add flags files carried from a rolled-back merge

A change rolled back from main keeps riding in on every branch cut from main while it was there (the e2e-boot-defer-audio-1223 change leaked into four queued rows on 2026-12-23, each set to roll back again). When mq-add queues a row, list files whose diff matches a merge the queue rolled back (rc 7/80) since the branch's merge base and refuse unless MQ_ADD_ALLOW_ROLLED_BACK=1. Test: a tests/repo case with a fake rolled-back merge that fails on main.

## Outcome

mq-add now refuses (rc 83, MQ_ADD_ROLLED_BACK_CARRY) a branch whose diff holds the blob a rolled-back merge wrote (tools/ci/mq-add-rolled-back-carry*.ts; MQ_ADD_ALLOW_ROLLED_BACK_CARRY=1 overrides). Test: tests/repo/mq-add-rolled-back-carry.test.ts.

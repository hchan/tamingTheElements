---
status: done
added: 2026-11-30
---

# mq-add.sh --status and --wait

The coordinator queues with `sh tools/ci/mq-add.sh` and had to grep the runner log for `mq: <branch> rc=N`. Add `--status <branch>` (queued | running | rc=N | unknown) and `--wait <branch> [--timeout SEC]` (via wait-until.sh, 124 on timeout). Queue-add behaviour and exit codes 64-72 unchanged.

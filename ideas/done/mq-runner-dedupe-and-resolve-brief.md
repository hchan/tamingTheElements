---
status: done
added: 2026-11-28
---

# mq-runner: dedupe mq.queue and write a resolve-and-requeue brief on rc 4/7

## Goal
Make mq-runner dedupe entries in `mq.queue`. When a merge exits with rc 4 or 7, append a "resolve and requeue" brief to `ready.md` so the coordinator can refill from it.

## Why
Duplicate queue rows waste merge slots, and a failed merge currently needs manual follow-up. An automatic brief keeps the pool busy (coordinator-loop rule 8). Add a test that fails without the change.

## Size
Small to medium (mq-runner script plus tests).

## Sim-blocked
no

## Shared files
`ready.md` and the merge-queue files (coordinator-owned; one builder).

## Shipped
2026-11-28: runner moved into the repo as tools/ci/mq-runner.ts (pure helpers in mq-runner-pure.ts, test tests/repo/mq-runner.test.ts); dedupes the queue by branch and appends a resolve brief to ready.md on rc 4/7. The old ~/claudetmp/mq-runner.sh should be replaced by `tsx tools/ci/mq-runner.ts` (coordinator).

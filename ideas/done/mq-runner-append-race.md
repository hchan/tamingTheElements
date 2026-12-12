---
status: done
priority: high
added: 2026-12-12
---

# mq-runner: queue rewrites lose concurrent appends

## Problem

mq-runner.ts rewrote the whole queue from a snapshot (dedupe) or via a read-modify-write (drop); a row appended by mq-add.sh (`>>`) in the window was lost (seen about 02:45 on 2026-12-12).

## Proposed fix

`rewriteQueue` in tools/ci/mq-runner-pure.ts: re-read the current file, apply only the change to it, write a temp file in the same dir, rename only if the file size did not grow since the re-read, else retry.

## Test

tests/repo/mq-runner-append-race.test.ts (in-memory fake fs; appends between snapshot and write, and between re-read and rename).

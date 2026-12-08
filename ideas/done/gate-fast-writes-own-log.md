---
status: done
added: 2026-12-02
---
# gate:fast writes its own log

## Problem
`builder:result` (tools/ci/builder-result.ts) wants a `--gate-log`, but `gate:fast` (tools/ci/gate-fast.ts) writes no log file, so builders hand-write or omit it and the result's evidence is unverifiable.

## Proposed fix
gate-fast tees its output to `.scratch/gate-fast.log` in the current worktree (overwritten per run, final line `gate:fast exit <n>`), including the "NOT VERIFIED ... skipped in a builder worktree" path. builder-result uses that path as the default gate log for `--gate gate:fast` without `--gate-log` when the file exists and is newer than HEAD's commit time; otherwise it records "no gate log".

## Test
Unit tests: default log path selection (present+fresh used; missing or stale gives "no gate log") and the log writer's final exit line.

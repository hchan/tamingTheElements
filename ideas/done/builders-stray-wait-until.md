---
status: done
added: 2026-12-02
sim: no
size: S
---

# Builders leave `wait-until.sh` helpers polling after they report

## Problem

Builders have left `tools/ci/wait-until.sh` helpers running after their final report, and each one notifies the coordinator later. `tools/ci/builder-result.ts` does not check for them (no process check in that file, 2026-12-02).

## Proposed fix

`builder:result` warns (and exits non-zero or prints a clear line) when a `wait-until.sh` process whose cwd is the worktree is still alive. The process listing is injected for tests.

## Test

Unit test with an injected process list: one stray helper in the worktree warns; one in another worktree, or none, stays silent.

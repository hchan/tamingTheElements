---
status: done
added: 2026-12-02
sim: no
size: S
---

# pc-gate notify: unreadable-status write failure must be loud

## Problem

`emitUnreadableStatus` (tools/ci/pc-gate-notify.ts:162-179) wraps mkdir, append and marker write in a bare `catch { return null }` (line 178). The caller `emitNotices` (tools/ci/pc-gate.ts:378) ignores the return value, so when the notify file cannot be written the RED alert about a corrupt pc-gate-status.json is lost with no trace on stderr or in the file.

## Proposed fix

In tools/ci/pc-gate-notify.ts only: when the write step fails, print `<line> (notify write failed: <code>)` to stderr and still return as now (the line when built, else null). Do not edit pc-gate.ts.

## Test

tests/repo/pc-gate-notify.test.ts: put a directory where the notify file should be (under the worktree `.scratch/`), call `emitUnreadableStatus` on a corrupt status, assert stderr got a line containing `RED unreadable status` and `notify write failed`. Fails before the change (no stderr output).
